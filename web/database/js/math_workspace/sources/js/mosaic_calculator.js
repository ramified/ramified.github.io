(() => {
  'use strict';

  // The browser receives this before this file; Node tests load the same pure
  // module directly.  Keeping the topology calculation outside the UI avoids
  // a second, subtly different quotient construction.
  const BackgroundHomology = (() => {
    if (typeof globalThis !== 'undefined' && globalThis.BackgroundHomology) return globalThis.BackgroundHomology;
    if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
      try { return require('./background_homology.js'); } catch (_) { return null; }
    }
    return null;
  })();
  const HyperbolicMetric = (() => {
    if (typeof globalThis !== 'undefined' && globalThis.MosaicHyperbolicMetric) return globalThis.MosaicHyperbolicMetric;
    if (typeof module !== 'undefined' && module.exports && typeof require === 'function') {
      try { return require('./mosaic_hyperbolic_metric.js'); } catch (_) { return null; }
    }
    return null;
  })();

  const {tk} = typeof module !== 'undefined' && module.exports
    ? require('../../../math_workspace_mosaic.js') : globalThis.MathWorkspaceMosaic;
  const SurfaceLoops = typeof module !== 'undefined' && module.exports
    ? require('./surface_loops.js') : globalThis.SurfaceLoops;
  const C = typeof module !== 'undefined' && module.exports
    ? require('./mosaic_universal_cover.js') : globalThis.UniversalCover;
  let boardReport = null;

  function tileLocalPoint(tileIndex, point) {
    const cell = geometry && geometry.cells[tileIndex];
    return cell && point ? { x: (point.x - cell.x) / geometry.radius, y: (point.y - cell.y) / geometry.radius } : null;
  }

  const BALL_COLOR = '#4f73c6';
  function drawUniversalCover(V,model,view,cam,ball) {
    const paper='#fffdf8', ink='#2f7d70', blue=BALL_COLOR, fill='#d3e5df', wash='#eef5f1', TAU=2*Math.PI;
    function begin(view) {
      const {ctx:g,width,height,dpr,x,y}=view;
      g.setTransform(dpr,0,0,dpr,0,0);
      g.fillStyle=paper; g.fillRect(0,0,width,height);
      g.translate(x,y);
      g.lineJoin=g.lineCap='round';
      return g;
    }
    function stroke(g,path,color,width,alpha=1) {
      g.lineWidth=width; g.strokeStyle=color; g.globalAlpha=alpha;
      g.stroke(path); g.globalAlpha=1;
    }
    function circle(g,x,y,r,bg,color,width=1.6) {
      g.beginPath(); g.arc(x,y,r,0,TAU);
      if (bg) { g.fillStyle=bg; g.fill(); }
      if (color) { g.strokeStyle=color; g.lineWidth=width; g.stroke(); }
    }
    // Each size class batches ordinary lines and seams separately. Only the
    // front of the sphere enters these paths.
    function layers() {
      return {base:new Path2D(), dots:new Path2D(), tint:new Path2D(), horizon:new Path2D(),
        rim:new Path2D(),groups:Array.from({length:6},()=>[new Path2D(),new Path2D()])};
    }
    function paint(g,L,inside=false) {
      if (model.boundary) { g.fillStyle=wash; g.fill(L.tint); }
      g.fillStyle=inside ? wash : fill; g.fill(L.base);
      L.groups.forEach(([ordinary,seams],i)=>{
        const strength=[.14,.24,.38,.55,.76,1][i];
        stroke(g,ordinary,ink,1.4*strength,.42*strength);
        stroke(g,seams,ink,2.8*strength,.94*strength);
      });
      if (view.space==='hemisphere') stroke(g,L.horizon,ink,1.4);
      g.fillStyle=paper; g.fill(L.dots); stroke(g,L.dots,ink,1.6);
    }
    function layer(L,size) {
      return L.groups[size<3 ? 0 : size<6 ? 1 : size<12 ? 2 : size<22 ? 3 : size<40 ? 4 : 5];
    }
    function cusp(L,x,y) {
      L.dots.moveTo(x+3.6,y); L.dots.arc(x,y,3.6,0,TAU);
    }
    // For a disc geodesic, the perpendicular displacement of its midpoint
    // follows from orthogonality to the rim. Avoid large circle centres.
    function segment(path,a,b,r,curved) {
      if (curved) {
        const cross=a.x*b.y-a.y*b.x, h=1-a.x*b.x-a.y*b.y;
        const t=cross/(h+Math.sqrt(h*h+cross*cross));
        const x=(a.y-b.y)*t, y=(b.x-a.x)*t;
        if ((x*x+y*y)*r*r>.02) {
          path.quadraticCurveTo(((a.x+b.x)/2+x)*r,((a.y+b.y)/2+y)*r,b.x*r,b.y*r);
          return;
        }
      }
      path.lineTo(b.x*r,b.y*r);
    }
    function planar(copies,L) {
      const r=V.scale, K=view.K, m=view.steps || model.mesh.refinement+1;
      for (const {tile,map,size,base} of copies) {
        const paths=layer(L,size);
        const region=base ? L.base : model.boundary && !view.source ? L.tint : null;
        const stride=view.source ? (size<12 ? 16 : size<42 ? 8 : size<100 ? 4 : size<220 ? 2 : 1) : 1;
        const at=i=>C.apply(map,tile.outline[i%tile.outline.length],K);
        const corners=tile.sides.map(e=>at(e.dir*m));
        if (region) region.moveTo(corners[0].x*r,corners[0].y*r);
        for (const e of tile.sides) {
          const {dir,link}=e;
          const own=!link || tile.index<link.index || (tile.index===link.index && dir<link.dir);
          if (!own && !region) continue;
          const path=paths[!link || link.group ? 1 : 0];
          let a=corners[dir];
          const end=corners[(dir+1)%corners.length];
          if (view.source && !link) {
            const x=Math.atan2(a.y,a.x), y=Math.atan2(end.y,end.x), ccw=tile.winding*map.s<0;
            if (region) region.arc(0,0,r,x,y,ccw);
            L.rim.moveTo(a.x*r,a.y*r); L.rim.arc(0,0,r,x,y,ccw);
            continue;
          }
          if (own) path.moveTo(a.x*r,a.y*r);
          for (let j=stride;j<=m;j+=stride) {
            const b=j===m ? end : at(dir*m+j), curved=K && !view.source && size>6;
            if (own) segment(path,a,b,r,curved);
            if (region) segment(region,a,b,r,curved);
            a=b;
          }
        }
        if (region) region.closePath();
        if (size>26) for (const q of tile.cusps) {
          const p=corners[q.corner];
          if (!K || r*(1-p.x*p.x-p.y*p.y)>13) cusp(L,p.x*r,p.y*r);
        }
      }
    }

    function horizon(a,b) {
      return C.normalize(a.map((x,i)=>x*Math.abs(b[2])+b[i]*Math.abs(a[2])));
    }
    function arc(path,a,b,r) {
      // Orthographic image of a great-circle arc, sampled to subpixel sagitta.
      if (C.dot(a,b)<1-.6/r) {
        const p=C.normalize(a.map((x,i)=>x+b[i]));
        arc(path,a,p,r); arc(path,p,b,r);
      } else path.lineTo(b[0]*r,b[1]*r);
    }
    function spherical(copies,L,inside=false) {
      const r=V.scale, m=model.mesh.refinement+1;
      const view=new Map(model.F.map((p,i)=>{
        const q=C.rotate(cam.R,p);
        if (inside) q[2]*=-1;
        return [i,q];
      }));
      for (const {tile,base} of copies) {
        const outline=tile.sides.flatMap(e=>e.ids.slice(0,-1).map(id=>view.get(id)));
        if (outline.every(p=>p[2]<0)) continue;
        const size=Math.sqrt(outline.reduce((s,p,i)=>{
          const q=outline[(i+1)%outline.length];
          return s+1-C.dot(p,q);
        },0)*2*m/tile.sides.length)*r;
        const paths=layer(L,size), boundary=[];
        for (let i=0;i<outline.length;i++) {
          const e=tile.sides[Math.floor(i/m)];
          let a=outline[i], b=outline[(i+1)%outline.length];
          if (a[2]<0 && b[2]<0) continue;
          if (a[2]<0) a=horizon(a,b);
          if (b[2]<0) b=horizon(b,a);
          if (base) boundary.push([a,b]);
          if (!e.link || tile.index<e.link.index || (tile.index===e.link.index && e.dir<e.link.dir)) {
            const path=paths[!e.link || e.link.group ? 1 : 0];
            path.moveTo(a[0]*r,a[1]*r); arc(path,a,b,r);
          }
        }
        if (boundary.length) {
          const first=boundary[0][0];
          L.base.moveTo(first[0]*r,first[1]*r);
          boundary.forEach(([a,b],i)=>{
            arc(L.base,a,b,r);
            const c=boundary[(i+1)%boundary.length][0];
            if (b!==c) {
              const start=Math.atan2(b[1],b[0]), end=Math.atan2(c[1],c[0]), ccw=b[0]*c[1]<b[1]*c[0];
              L.base.arc(0,0,r,start,end,ccw);
              if (model.boundary) {
                L.horizon.moveTo(b[0]*r,b[1]*r);
                L.horizon.arc(0,0,r,start,end,ccw);
              }
            }
          });
          L.base.closePath();
        }
        if (size>26) for (const q of tile.cusps) {
          const p=view.get(q.id);
          if (p[2]>.015) cusp(L,p[0]*r,p[1]*r);
        }
      }
    }

    function drawLift(g,inside=false) {
      const r=V.scale, front=new Path2D(), back=new Path2D();
      let a, active;
      for (const q of ball.trail) {
        const b=C.screenPoint(cam,ball,q);
        if (view.K>0) {
          if (a) {
            const piece=(p,u,v)=>{
              if (active!==p) p.moveTo(u[0]*r,u[1]*r);
              active=p; arc(p,u,v,r);
            };
            if ((a[2]<0)!==(b[2]<0)) {
              const h=horizon(a,b);
              piece(a[2]<0 ? back : front,a,h); piece(b[2]<0 ? back : front,h,b);
            } else piece(b[2]<0 ? back : front,a,b);
          }
        } else if (a) segment(front,a,b,r,view.K && !view.source);
        else front.moveTo(b.x*r,b.y*r);
        a=b;
      }
      const hidden=view.K>0 && a[2]<0;
      const position={x:(a.x ?? a[0])*r,y:(a.y ?? a[1])*r};
      function marker(behind=false) {
        if (V.aimed) drawBackgroundBilliardDirectionArrow(g,{position,direction:C.screenDirection(cam,ball)},36);
        if (behind) circle(g,position.x,position.y,5,null,blue,1.4);
        else circle(g,position.x,position.y,6,blue,paper);
      }
      if (inside) {
        stroke(g,back,blue,2.8,.85);
        if (hidden) marker();
        return;
      }
      g.setLineDash([4,4]);
      stroke(g,back,blue,1.4,.7);
      if (hidden) marker(true);
      g.setLineDash([]);
      stroke(g,front,blue,2.8,.85);
      if (!hidden) marker();
    }
    const copies=C.visibleCopies(view,cam,V,ball), L=layers(), r=V.scale;
    if (view.K>0) spherical(copies,L);
    else planar(copies,L);
    const g=begin(V);
    g.save();
    if (view.K) {
      circle(g,0,0,r,model.boundary && !view.source ? null : wash); g.clip();
    } else if (!model.boundary) {
      g.fillStyle=wash; g.fillRect(-V.x,-V.y,V.width,V.height);
    }
    // Looking through the open equator exposes the inside of the cap.
    // Paint it first. Only the part occluded by the front gets dashes.
    const inside=view.space==='hemisphere' && cam.R[2][2]<0;
    if (inside) {
      const far=layers();
      spherical(copies,far,true);
      paint(g,far,true);
      if (ball) drawLift(g,true);
    }
    paint(g,L);
    if (view.K>0) {
      const shade=g.createRadialGradient(0,0,0,0,0,r);
      shade.addColorStop(0,'rgba(255,253,248,.26)');
      shade.addColorStop(.7,'rgba(47,125,112,0)');
      shade.addColorStop(1,'rgba(47,125,112,.13)');
      g.fillStyle=shade;
      if (model.boundary) g.fill(L.base);
      else g.fillRect(-r,-r,2*r,2*r);
    }
    if (inside) g.clip(L.base);
    if (ball) drawLift(g);
    g.restore();
    if (view.source) {
      // The strip omits only two isolated ideal points. The convex case
      // has a limit set between the arcs of the developed boundary.
      if (model.K>=0) circle(g,0,0,r,null,ink,2.8);
      else {
        circle(g,0,0,r,null,'rgba(47,125,112,.42)',1.4);
        stroke(g,L.rim,ink,2.8);
      }
    } else if (view.space==='region') circle(g,0,0,r,null,'rgba(47,125,112,.42)',1);
    else if (model.K && !model.boundary) circle(g,0,0,r,null,ink,1.4);
  }

  function bindUniversalCover() {
    const get=name=>document.getElementById('cover-'+name);
    const canvas=get('canvas'), picture=get('picture'), follow=get('follow'), status=get('status');
    const play=get('play'), restart=get('restart'), recenter=get('recenter');
    let worker, current, drag, onReady, pending=false;

    function home() {
      const {model,picture}=current;
      const view=picture==='conformal' ? model.disc : model;
      const row=model.space==='hemisphere' ? 1 : model.K ? 0 : Math.floor(state.rows/2);
      const middle=row*state.cols+Math.floor(state.cols/2);
      const index=model.surface.tiles.reduce((i,t)=>Math.abs(t.index-middle)<Math.abs(i-middle) ? t.index : i,
        model.first.boardIndex);
      current.cam=C.camera(view,model.sigma?.length ? 2*index : index);
      current.pan={x:0,y:0};
    }
    function render() {
      pending=false;
      if (!current?.model || current!==spaceView.session?.cover) return;
      const {model,cam,ball}=current;
      const view=current.picture==='conformal' ? model.disc : model;
      if (current.follow && ball) C.follow(cam,ball);
      const {width,height}=canvas.getBoundingClientRect();
      if (width<1 || height<1) return;
      const dpr=window.devicePixelRatio || 1, pixels=Math.round(width*dpr);
      if (canvas.width!==pixels) canvas.width=canvas.height=pixels;
      drawUniversalCover({width,height,dpr,x:width/2,y:height/2,ctx:canvas.getContext('2d'),
        aimed:!!spaceView.session.ball?.direction,scale:C.viewScale(view,width,height)},model,view,cam,ball);
    }
    function schedule() {
      if (!pending) { pending=true; requestAnimationFrame(render); }
    }
    function sync() {
      if (!current || current!==spaceView.session?.cover) return;
      const {model,error}=current, b=backgroundBilliardState();
      const running=b.playing && spaceView.session.driver===stepBackgroundBilliardAnimation;
      const label=running ? 'Pause' : 'Play';
      if (play.textContent!==label) play.textContent=label;
      play.disabled=!model;
      restart.disabled=!model || !b.launch;
      recenter.disabled=follow.disabled=!model;
      picture.parentElement.hidden=!model?.boundary;
      picture.value=current.picture;
      follow.checked=current.follow;
      canvas.hidden=!!error;
      let text=error || 'Computing …';
      if (model) {
        const name={region:'a convex region in 𝔻',strip:'a strip in ℂ',hemisphere:'a hemisphere',
          disc:'the disc 𝔻',plane:'the plane ℂ',sphere:'the sphere ℂP¹'}[model.space];
        text='χ = '+String(model.chi).replace('-','−')+'. '+(current.picture==='conformal'
          ? 'The interior of the universal cover is the disc 𝔻.'
          : 'The universal cover is '+name+'.');
        if (current.ball?.atLimit) text='The ball tends to the boundary and never reaches it.';
        schedule();
      }
      if (status.textContent!==text) status.textContent=text;
    }
    function detach() {
      worker?.terminate();
      worker=current=drag=onReady=null;
    }
    function apply() {
      const session=spaceView.session, cover=session.cover;
      if (current===cover) return;
      detach();
      current=cover;
      sync();
      if (cover.model || cover.error) return;
      const accept=({result,error})=>{
        if (cover!==current || session.cover!==cover) return;
        worker.terminate();
        worker=null;
        if (result) {
          cover.model=C.unpack(result);
          home();
          if (cover.saved) resumeCover(cover.saved);
          else syncLift(session);
          onReady?.();
          onReady=null;
        } else {
          cover.error=error==='Disconnected surface' ? 'S is not connected.' : 'Could not compute the cover.';
          if (error!=='Disconnected surface') console.warn('Universal Cover',error);
        }
        sync();
      };
      worker=new Worker('js/mosaic_hyperbolic_metric_worker.js?v=20270101-motion-1');
      worker.onmessage=e=>accept(e.data);
      worker.onerror=e=>accept({error:e.message});
      worker.postMessage({type:'cover',surface:hyperbolicMetricSurfaceSnapshot()});
    }
    picture.onchange=()=>{
      changeCoverPicture(picture.value);
      drag=null;
      sync();
    };
    play.onclick=toggleBackgroundBilliardPlayback;
    restart.onclick=()=>restartBackgroundBilliardFromLaunch(true);
    recenter.onclick=()=>{ current.follow=false; home(); sync(); };
    follow.onchange=()=>{ current.follow=follow.checked; schedule(); };
    function point(e) {
      const rect=canvas.getBoundingClientRect(), {width,height}=rect;
      const view=current.picture==='conformal' ? current.model.disc : current.model;
      const r=C.viewScale(view,width,height);
      let x=(e.clientX-rect.left-width/2)/r,y=(e.clientY-rect.top-height/2)/r;
      const length=Math.hypot(x,y);
      if (view.K>0) return length>1 ? [x/length,y/length,0] : [x,y,Math.sqrt(Math.max(0,1-x*x-y*y))];
      if (view.K && length>.985) { x*=.985/length; y*=.985/length; }
      return {x,y};
    }
    canvas.onpointerdown=e=>{
      if (!current?.model || e.button!==0 || !e.isPrimary) return;
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,p:point(e),x:e.clientX,y:e.clientY};
    };
    canvas.onpointermove=e=>{
      if (drag?.id!==e.pointerId) return;
      const p=point(e), {pan}=current;
      current.follow=follow.checked=false;
      current.pan={x:pan.x+e.clientX-drag.x,y:pan.y+e.clientY-drag.y};
      C.pan(current.cam,drag.p,p);
      Object.assign(drag,{p,x:e.clientX,y:e.clientY});
      schedule();
    };
    canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
      if (drag?.id===e.pointerId) drag=null;
    };
    return {apply,detach,sync,schedule,whenReady(fn) {
      if (current.model) fn();
      else onReady=fn;
    }};
  }

  function changeCoverPicture(picture) {
    const {session}=spaceView, cover=session.cover;
    if (picture===cover.picture) return;
    cover.picture=picture;
    const {model,cam,ball}=cover;
    if (!model) return;
    cover.cam=C.switchCamera(cam,picture==='conformal' ? model.disc : model);
    if (ball && (!session.driver || session.driver===stepBackgroundBilliardAnimation)) {
      const local=ball.local;
      C.setPicture(ball,picture);
      if (local!==ball.local) {
        projectBall({...session.ball,local:ball.local});
        publishBall();
      }
    }
  }

  function syncLift(session) {
    const {cover,ball}=session;
    if (!cover.model || !ball?.local) return;
    if (!cover.ball) {
      const start=cover.pending[0] || ball;
      cover.ball=C.ball(cover.model,start.tileIndex,start.local,start.direction || undefined);
    }
    for (const step of cover.pending) C.flatStep(cover.ball,step);
    cover.pending.length=0;
  }

  // Capture crossings independently of the visible Billiards trail slider.
  // Samples can arrive before the first worker result or while the tab is closed.
  function flatSample(dir) {
    const cover=spaceView.session?.cover;
    if (!cover) return;
    const {position,tileIndex,direction}=backgroundBilliardState();
    const step={tileIndex,local:tileLocalPoint(tileIndex,position),direction,dir};
    if (cover.ball) C.flatStep(cover.ball,step);
    else {
      cover.pending.push(step);
      if (cover.pending.length>1500) {
        cover.pending.shift();
        cover.pending[0].dir=null;
      }
    }
  }

  function advanceCover(elapsed) {
    const {session}=spaceView, {model,ball,picture}=session.cover;
    C.setPicture(ball,picture);
    if (model.boundary && !ball.ray && !ball.reflected) ball.waitSeconds=(ball.waitSeconds || 0)+elapsed/1000;
    // One fixed conversion per surface, matching speeds away from the walls.
    const speed=(model.K===0 ? 1.65 : .55)*state.backgroundBilliardSpeed/.2;
    const factor=ball.ray ? model.disc.speed : 1;
    C.advance(ball,speed*factor*elapsed/1000,null,session.boardRadius || geometry.radius);
    const point=({index,local,cut})=>{
      const cell=geometry.cells[index];
      return {tileIndex:index,x:cell.x+local.x*geometry.radius,y:cell.y+local.y*geometry.radius,
        breakBefore:!!cut,colorMode:'blue'};
    };
    Object.assign(backgroundBilliardState(),{tileIndex:ball.index,position:point(ball),
      direction:C.boardDirection(ball),hitCusp:false,trailPoints:ball.trail.map(point),hitPoints:[]});
    if (ball.atLimit) stopBackgroundBilliard(false);
  }

  function resumeCover(saved) {
    const {session}=spaceView, {cover}=session;
    if (!cover.model) { cover.saved=saved; return; }
    cover.saved=null;
    cover.pending.length=0;
    // If Billiards was restored first, it already owns the session clock.
    const flat=saved.ball?.playing && !saved.playing && session.driver && session.driver!==stepBackgroundBilliardAnimation;
    if (!flat) session.driver=null;
    session.ball=structuredClone(saved.ball);
    if (session.ball) session.ball.playing=!!flat;
    projectBall(session.ball);
    C.resume(cover,saved.view);
    syncLift(session);
    if (saved.playing) toggleBackgroundBilliardPlayback();
    else publishBall();
  }

  const LATTICES = {
    hexagonal: {
      label: 'hexagonal',
      dirNames: ['E', 'SE', 'SW', 'W', 'NW', 'NE'],
      opposite: [3, 4, 5, 0, 1, 2],
      angles: [0, 60, 120, 180, 240, 300].map(toRadians),
      vertexAngles: [30, 90, 150, 210, 270, 330].map(toRadians),
      sides: 6,
      forwardDirs: [0, 1, 2],
      shape: 'hex'
    },
    square: {
      label: 'square',
      dirNames: ['E', 'S', 'W', 'N'],
      opposite: [2, 3, 0, 1],
      angles: [0, 90, 180, 270].map(toRadians),
      sides: 4,
      forwardDirs: [0, 1],
      shape: 'square'
    }
  };
  const MAX_BOARD = 20;
  const MIN_BOARD = 2;
  const MAX_DUAL_GRAPH_PRESET_GENUS = 12;
  const MIN_VIEW_SCALE = 0.45;
  const MAX_VIEW_SCALE = 2.8;
  const DEFAULT_RIEMANN_NODE_RADII = [1.1, 0.5, 0.47, 0.43, 0.39, 0.35, 0.35];
  const DEFAULT_RIEMANN_NODE_POSITIONS = [0, 0.12, 0.24, 0.36, 0.48, 0.84, 1];
  const RIEMANN_LOOP_FINAL_INDEX = 22;
  const RIEMANN_LOOP_PASS_INDEX = RIEMANN_LOOP_FINAL_INDEX - 1;
  const DEFAULT_RIEMANN_LOOP_NODE_POSITIONS = Array.from({ length: RIEMANN_LOOP_FINAL_INDEX + 1 }, (_, index) => (
    index >= RIEMANN_LOOP_PASS_INDEX ? 1 : Math.max(index * 0.02, 1 - ((RIEMANN_LOOP_PASS_INDEX - index) * 0.1))
  ));
  const DEFAULT_RIEMANN_LOOP_TANGENT_SCALE = 0.4;
  const RIEMANN_LOOP_NODE_POSITION_GAP = 0.01;
  const DRAW_START_EDGE_RATIO = 0.42;
  const DRAW_EXIT_EDGE_RATIO = 0.94;
  const DRAW_BACKTRACK_EDGE_RATIO = 1.03;
  const PICK_UNCONNECTED_LIFT_ALPHA = 0.32;
  const HEX_AXIAL_DELTAS = [
    [1, 0],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [0, -1],
    [1, -1]
  ];
  const MOSAIC_THEME = {
    pipe: '#2f3437'
  };
  const GRAPH_COLOR = '#2f7d70';
  const GRAPH_FONT = '"Cambria Math","STIX Two Math","Times New Roman",serif';
  const COMPONENT_COLOR_PALETTE = ['#b23a48', '#1f7a8c', '#6a4c93', '#c47f17'];
  const GLUED_BOUNDARY_COLORS = ['#1f7a8c', '#b23a48', '#6a4c93', '#4f73c6', '#2f855a', '#8a4f7d'];
  const GLUE_FLAP_DEPTH_RATIO = 0.22;
  const MIN_GLUE_FLAP_LABEL_CSS_PX = 10;
  const HOMOLOGY_COLORS = ['#18748a', '#b23a48', '#6a4c93', '#4f73c6', '#278050', '#8a4f7d'];
  const DEFAULT_SEIFERT_BAND_WIDTH = 0.42;
  const MIN_SEIFERT_BAND_WIDTH = 0.24;
  const MAX_SEIFERT_BAND_WIDTH = 0.78;
  const DEFAULT_SEIFERT_SURFACE_COLOR = '#d8b071';
  const SEIFERT_BOUNDARY_COLOR_PALETTE = ['#8b5a2b', '#2f7d5c', '#2f6f9f', '#8a5aa6', '#b65f5f', '#7c8b32', '#b17234', '#26807b'];
  const DEFAULT_BACKGROUND_CUSP_MARKER_SCALE = 0.7;
  const DEFAULT_BACKGROUND_BILLIARD_SPEED = 0.2;
  const DEFAULT_BACKGROUND_BILLIARD_TRAIL_LENGTH = 200;
  const DEFAULT_BACKGROUND_BILLIARD_TRAIL_INFINITY = 400;
  const DEFAULT_BACKGROUND_BILLIARD_ARROW_LENGTH = 20;
  const DEFAULT_BACKGROUND_BILLIARD_HIT_MARKERS = 'boundary';
  const BACKGROUND_BILLIARD_MAX_HITS = 720;
  const BACKGROUND_BILLIARD_MAX_COLLISIONS_PER_FRAME = 80;
  const EXPORT_TYPES = {
    ALL: 'all',
    BACKGROUND: 'background'
  };
  const EXPORT_FORMATS = {
    DSL: 'dsl',
    VERBOSE: 'verbose'
  };
  const KNOT_PRESETS = [
    {
      id: 'hopf-link',
      label: 'Hopf link',
      payload: {
        name: 'Hopf link preset',
        diagramType: 'link',
        lattice: 'hexagonal',
        inputMode: 'tiling',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, null, null, null, null,
          null, [[0, 2]], [[3, 1], [0, 2]], [[1, 3]], null,
          null, [[5, 1]], [[5, 1]], [[2, 4]], [[2, 4]],
          null, [[4, 0]], [[4, 0], [3, 5]], [[3, 5]], null,
          null, null, null, null, null
        ]
      },
      squarePayload: {
        name: 'Hopf link preset',
        diagramType: 'link',
        lattice: 'square',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          [[1, 0]], [[2, 0]], [[2, 1]], null, null,
          [[1, 3]], [[0, 1]], [[3, 1], [0, 2]], [[1, 2]], null,
          [[0, 3]], [[3, 1], [0, 2]], [[3, 2]], [[1, 3]], null,
          null, [[3, 0]], [[2, 0]], [[2, 3]], null,
          null, null, null, null, null
        ]
      }
    },
    {
      id: 'solomon-link',
      label: 'Solomon link (L4a1)',
      payload: {
        name: 'Solomon link preset',
        diagramType: 'link',
        lattice: 'hexagonal',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, null, [[1, 2]], null, null,
          [[0, 1]], [[5, 2], [0, 3]], [[1, 3], [2, 4]], null, null,
          null, [[4, 0], [5, 1]], [[2, 5], [3, 0]], [[3, 4]], null,
          null, [[4, 5]], null, null, null,
          null, null, null, null, null
        ]
      },
      squarePayload: {
        name: 'Solomon link preset',
        diagramType: 'link',
        lattice: 'square',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, [[0, 1]], [[1, 2]], null, null,
          [[0, 1]], [[3, 1], [0, 2]], [[0, 2], [1, 3]], [[1, 2]], null,
          [[3, 0]], [[2, 0], [3, 1]], [[1, 3], [2, 0]], [[2, 3]], null,
          null, [[3, 0]], [[2, 3]], null, null,
          null, null, null, null, null
        ]
      }
    },
    {
      id: 'whitehead-link',
      label: 'Whitehead link (L5a1)',
      payload: {
        name: 'Whitehead link preset',
        diagramType: 'link',
        lattice: 'hexagonal',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, null, [[2, 1]], null, null,
          null, [[0, 2], [1, 5]], [[4, 2], [1, 3]], null, null,
          null, [[5, 1]], [[1, 4], [5, 2]], [[2, 4]], null,
          null, [[5, 1], [4, 0]], [[3, 5], [2, 4]], null, null,
          null, null, [[4, 5]], null, null
        ]
      },
      squarePayload: {
        name: 'Whitehead link preset',
        diagramType: 'link',
        lattice: 'square',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, null, [[1, 0]], [[2, 1]], null,
          [[0, 1]], [[0, 2]], [[0, 2], [1, 3]], [[3, 1], [0, 2]], [[1, 2]],
          [[3, 1]], [[0, 1]], [[1, 3], [0, 2]], [[3, 2]], [[1, 3]],
          [[3, 0]], [[3, 1], [2, 0]], [[2, 0], [1, 3]], [[2, 0]], [[2, 3]],
          null, [[3, 0]], [[2, 3]], null, null
        ]
      }
    },
    {
      id: 'trefoil',
      label: 'Trefoil knot (3_1)',
      payload: {
        name: 'Trefoil knot preset',
        diagramType: 'link',
        lattice: 'hexagonal',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, null, null, null, null,
          null, [[1, 0]], [[2, 0], [3, 1]], [[3, 2]], null,
          null, null, [[0, 4], [1, 5]], [[4, 2], [5, 3]], null,
          null, null, [[5, 4]], null, null,
          null, null, null, null, null
        ]
      },
      squarePayload: {
        name: 'Trefoil knot preset',
        diagramType: 'link',
        lattice: 'square',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, [[0, 1]], [[1, 2]], null, null,
          [[0, 1]], [[0, 2], [3, 1]], [[1, 3], [0, 2]], [[1, 2]], null,
          [[3, 0]], [[3, 1], [2, 0]], [[1, 0], [2, 3]], [[2, 3]], null,
          null, [[3, 0]], [[2, 3]], null, null,
          null, null, null, null, null
        ]
      }
    },
    {
      id: 'figure-eight',
      label: 'Figure-eight knot (4_1)',
      payload: {
        name: 'Figure-eight knot preset',
        diagramType: 'link',
        lattice: 'hexagonal',
        inputMode: 'tiling',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, null, [[1, 2]], null, null,
          [[0, 1]], [[2, 0], [5, 3]], [[3, 1], [4, 2]], null, null,
          null, [[4, 0], [5, 1]], [[5, 2], [3, 0]], [[3, 2], [1, 4]], null,
          null, [[5, 0], [4, 1]], [[5, 2], [3, 0]], [[3, 4]], null,
          null, null, [[4, 5]], null, null
        ]
      },
      squarePayload: {
        name: 'Figure-eight knot preset',
        diagramType: 'link',
        lattice: 'square',
        inputMode: 'draw',
        rows: 5,
        cols: 5,
        boundary: 'open',
        tiles: [
          null, [[0, 1]], [[1, 2]], null, null,
          [[0, 1]], [[3, 2], [1, 0]], [[2, 0], [1, 3]], [[2, 1]], null,
          [[3, 0]], [[2, 0], [1, 3]], [[1, 3], [2, 0]], [[2, 1], [3, 0]], [[2, 1]],
          null, [[0, 3]], [[1, 2], [0, 3]], [[3, 1], [0, 2]], [[3, 2]],
          null, null, [[0, 3]], [[3, 2]], null
        ]
      }
    }
  ];
  const DUAL_GRAPH_PRESETS = [
    { id: 'random-stable-curve', label: 'Random stable curve' },
    { id: 'moduli', label: 'M_g,n stable graph' }
  ];

  const COMPACT_DUAL_GRAPH_LAYOUT_SCALE = 0.5;
  const MINI_FORCE_EDGE_LENGTH = 12;
  const DEGENERATION_FORCE_LIMIT = 20;
  const DEGENERATION_FORCE_DURATION_MS = 5000;
  const TESSELLATED_PALETTE_HEX_WIDTH = 44;
  const TESSELLATED_PALETTE_HEX_HEIGHT = 50;
  const TESSELLATED_PALETTE_HEX_GAP = 0;
  const TESSELLATED_PALETTE_SQUARE_SIZE = 44;
  const TESSELLATED_PALETTE_SQUARE_GAP = 0;
  const hyperbolicMetricCache = new Map();

  const state = {
    rows: 5,
    cols: 5,
    lattice: 'hexagonal',
    diagramType: 'link',
    boundaryMode: 'grid',
    wrapped: false,
    tiles: [],
    removedTiles: new Set(),
    cutEdges: new Set(),
    gluedEdges: [],
    inputHoles: new Set(),
    pendingGlueEdge: null,
    pendingGlueChains: null,
    backgroundMultiEdges: true,
    backgroundChainLength: 1,
    backgroundChainReversed: false,
    backgroundGlueWarning: '',
    backgroundGlueFlicker: null,
    backgroundOrientability: null,
    backgroundCuspMarkerScale: DEFAULT_BACKGROUND_CUSP_MARKER_SCALE,
    backgroundBilliardSpeed: DEFAULT_BACKGROUND_BILLIARD_SPEED,
    backgroundBilliardTrailLength: DEFAULT_BACKGROUND_BILLIARD_TRAIL_LENGTH,
    backgroundBilliardArrowLength: DEFAULT_BACKGROUND_BILLIARD_ARROW_LENGTH,
    backgroundBilliardHitMarkers: DEFAULT_BACKGROUND_BILLIARD_HIT_MARKERS,
    backgroundMetric: 'flat',
    hyperbolicMetricMethod: 'discrete',
    hyperbolicMetricRefinement: 'auto',
    hyperbolicMetricHeatmap: 'off',
    hyperbolicMetricResult: null,
    hyperbolicMetricStatus: 'idle',
    hyperbolicMetricMessage: '',
    hyperbolicMetricTopologyKey: '',
    hyperbolicMetricRequestId: 0,
    hyperbolicMetricWorker: null,
    backgroundHoverCusp: null,
    // The native snapshot stores values, never workers or animation callbacks.
    get savedLoops() {
      const session = spaceView.session;
      if (session && (spaceView.role === 'mosaic-homology' || (spaceView.role === 'mosaic-view' && !session.has('loops'))))
        return loopSnapshot();
    },
    set savedLoops(value) { spaceView.restoredLoops = value; },
    backgroundBilliard: {
      tileIndex: -1,
      position: null,
      direction: null,
      aimPoint: null,
      hitPoints: [],
      trailPoints: [],
      trailColorMode: 'blue',
      playing: false,
      frame: null,
      lastTime: 0,
      launch: null
    },
    selectedBackgroundCusp: null,
    edits: 0,
    showErrors: true,
    showCoords: false,
    showGlueFlaps: false,
    glueFlapTargetOnHover: true,
    colorComponents: true,
    displayPick: false,
    showCusps: false,
    showSeifertSurface: false,
    showSeifertBackground: false,
    colorSeifertBoundaries: false,
    seifertBandWidth: DEFAULT_SEIFERT_BAND_WIDTH,
    seifertSurfaceColor: DEFAULT_SEIFERT_SURFACE_COLOR,
    componentColors: [],
    drawAction: 'reorder',
    knotCodeKind: 'pd',
    wrappedViewMode: 'periodic',
    viewScale: 1,
    viewX: 0,
    viewY: 0,
    inputMode: 'draw',
    backgroundReturnInputMode: 'draw',
    backgroundAction: 'tile',
    displayPickInputLocked: false,
    displayPickReturnMode: 'draw',
    editMode: 'rotate',
    vertexDecorations: {},
    halfEdgeDecorations: {},
    standardDualGraphInput: null,
    halfEdgeLabelStyle: 'number',
    clearVertexDecorations: true,
    clearHalfEdgeDecorations: true,
    selectedTile: null,
    selectedPaletteId: '',
    drag: null,
    dragPoint: null,
    dragPreviewIndex: -1,
    pickedComponent: null,
    pickedAnchor: null,
    pickHoverHit: null,
    drawPreviewHit: null,
    hoverIndex: -1,
    backgroundHoverEdge: null,
    gluedHover: null,
    dualGraphLayout: null,
    dualGraphLayoutMethod: 'force',
    dualGraphSimulation: null,
    dualGraphDragging: null,
    dualGraphAnimating: false,
    dualGraphDegenerations: [],
    dualGraphDegenerationLayouts: new Map(),
    dualGraphDegenerationCurrentLayouts: new Map(),
    dualGraphDegenerationSourceKey: '',
    dualGraphDegenerationHoverTimer: null,
    dualGraphDegenerationAnimations: new Map(),
    dualGraphDegenerationsWide: false,
    dualGraphDegenerationInitialLayout: 'shell',
    dualGraphDegenerationForceEnabled: true,
    emphasizeDegenerations: false,
    decorationHoverHit: null,
    riemannSurfaceModel: null,
    selectedRiemannVertex: null,
    dualGraphInvariantsExpanded: true,
    riemannNodeRadii: DEFAULT_RIEMANN_NODE_RADII.slice(),
    riemannLoopNodePositions: DEFAULT_RIEMANN_LOOP_NODE_POSITIONS.slice(),
    riemannLoopTangentScale: DEFAULT_RIEMANN_LOOP_TANGENT_SCALE,
    showRiemannDebugCircles: false,
    showRiemannBezierCurve: false,
    showDualGraphCanvas: false,
    showRiemannSurfaceCanvas: false,
    showAlgebraicCurveCanvas: false,
  };

  const refs = {};
  let geometry = null;
  let pointerState = null;
  const activePointers = new Map();
  let pinchState = null;
  let longPressTimer = null;
  let longPressFired = false;
  let suppressCardToggleUntil = 0;
  let tileDragGhost = null;
  let tileDragSource = null;
  let drawState = null;
  let decorationClickTimer = null;

  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', init);

  function init() {
    collectRefs();
    syncBoardInputBounds();
    bindControls();
    bindCards();
    bindCanvas();
    initCustomTooltips();

    createBoard(5, 5, state.lattice, state.wrapped);
    setupCalculatorInputSettings();
  }

  function collectRefs() {
    refs.canvas = document.getElementById('mosaic-canvas');
    refs.canvasWrap = document.getElementById('canvas-wrap');
    refs.statusBadge = document.getElementById('status-badge');
    refs.statusLine = document.getElementById('status-line');
    refs.infoLine = document.getElementById('info-line');
    refs.gridRows = document.getElementById('grid-rows');
    refs.gridCols = document.getElementById('grid-cols');
    refs.diagramType = document.getElementById('diagram-type');
    refs.inputMode = document.getElementById('input-mode');
    refs.inputDecorationOption = refs.inputMode
      ? refs.inputMode.querySelector('option[value="decoration"]')
      : null;
    refs.latticeSelect = document.getElementById('lattice-select');
    refs.boundaryMode = document.getElementById('boundary-mode');
    refs.wrapBoard = document.getElementById('wrap-board');
    refs.diagramTypeRow = document.getElementById('diagram-type-row');
    refs.inputModeRow = document.getElementById('input-mode-row');
    refs.inputBackgroundOption = refs.inputMode
      ? refs.inputMode.querySelector('option[value="background"]')
      : null;
    refs.backgroundAction = document.getElementById('background-action');
    refs.backgroundReverseGlueOption = refs.backgroundAction
      ? refs.backgroundAction.querySelector('option[value="reverse-glue"]')
      : null;
    refs.backgroundMultiEdgeRow = document.getElementById('background-multi-edge-row');
    refs.backgroundMultiEdges = document.getElementById('background-multi-edges');
    refs.backgroundBeginSecondChain = document.getElementById('background-begin-second-chain');
    refs.backgroundChainSettingsRow = document.getElementById('background-chain-settings-row');
    refs.backgroundChainLength = document.getElementById('background-chain-length');
    refs.backgroundChainReversed = document.getElementById('background-chain-reversed');
    refs.backgroundMetricToggle = document.getElementById('background-metric-toggle');
    refs.billiardStatus = document.getElementById('billiard-status');
    refs.backgroundBilliardRestart = document.getElementById('background-billiard-restart');
    refs.backgroundBilliardPlay = document.getElementById('background-billiard-play');
    refs.backgroundBilliardClear = document.getElementById('background-billiard-clear');
    refs.backgroundBilliardSpeed = document.getElementById('background-billiard-speed');
    refs.backgroundBilliardSpeedValue = document.getElementById('background-billiard-speed-value');
    refs.hyperbolicMetricDebugCard = document.getElementById('hyperbolic-metric-debug-card');
    refs.hyperbolicMetricSolver = document.getElementById('hyperbolic-metric-solver');
    refs.hyperbolicMetricRefinement = document.getElementById('hyperbolic-metric-refinement');
    refs.hyperbolicMetricHeatmap = document.getElementById('hyperbolic-metric-heatmap');
    refs.hyperbolicMetricDebugReadout = document.getElementById('hyperbolic-metric-debug-readout');
    refs.hyperbolicHeatmapLegend = document.getElementById('hyperbolic-heatmap-legend');
    refs.hyperbolicHeatmapLegendLabel = document.getElementById('hyperbolic-heatmap-legend-label');
    refs.homologyGroup = document.getElementById('homology-group');
    refs.computeHomology = document.getElementById('compute-homology');
    refs.showHomology = document.getElementById('show-homology');
    refs.relaxHomologyCords = document.getElementById('relax-homology-cords');
    refs.drawHomologyLoop = document.getElementById('draw-homology-loop');
    refs.homologyLengths = document.getElementById('homology-lengths');
    refs.homologyInset = document.getElementById('homology-inset');
    refs.homologyDisc = document.getElementById('homology-disc');
    refs.homologyCaption = document.getElementById('homology-caption');
    refs.homologyStatus = document.getElementById('homology-status');
    refs.backgroundCuspMarkerRow = document.getElementById('background-cusp-marker-row');
    refs.backgroundCuspMarkerScale = document.getElementById('background-cusp-marker-scale');
    refs.backgroundCuspMarkerScaleValue = document.getElementById('background-cusp-marker-scale-value');
    refs.editMode = document.getElementById('edit-mode');
    refs.drawAction = document.getElementById('draw-action');
    refs.dualDrawOptions = [...refs.drawAction.querySelectorAll('option[value="edge"],option[value="vertex"]')];
    refs.halfEdgeLabelStyle = document.getElementById('half-edge-label-style');
    refs.randomHalfEdgeLabels = document.getElementById('random-half-edge-labels');
    refs.clearDecorations = document.getElementById('clear-decorations');
    refs.clearVertexDecorations = document.getElementById('clear-vertex-decorations');
    refs.clearHalfEdgeDecorations = document.getElementById('clear-half-edge-decorations');
    refs.applyPick = document.getElementById('apply-pick');
    refs.showErrors = document.getElementById('show-errors');
    refs.showCoords = document.getElementById('show-coords');
    refs.glueFlapsRow = document.getElementById('glue-flaps-row');
    refs.showGlueFlaps = document.getElementById('show-glue-flaps');
    refs.glueFlapTargetOnHover = document.getElementById('glue-flap-target-on-hover');
    refs.colorComponents = document.getElementById('color-components');
    refs.displayPick = document.getElementById('display-pick');
    refs.showCuspsRow = document.getElementById('show-cusps-row');
    refs.showCusps = document.getElementById('show-cusps');
    refs.showSeifertSurfaceRow = document.getElementById('show-seifert-surface-row');
    refs.showSeifertSurface = document.getElementById('show-seifert-surface');
    refs.showSeifertBackgroundRow = document.getElementById('show-seifert-background-row');
    refs.showSeifertBackground = document.getElementById('show-seifert-background');
    refs.colorSeifertBoundariesRow = document.getElementById('color-seifert-boundaries-row');
    refs.colorSeifertBoundaries = document.getElementById('color-seifert-boundaries');
    refs.seifertSurfaceColorRow = document.getElementById('seifert-surface-color-row');
    refs.seifertSurfaceColor = document.getElementById('seifert-surface-color');
    refs.seifertBandWidthRow = document.getElementById('seifert-band-width-row');
    refs.seifertBandWidth = document.getElementById('seifert-band-width');
    refs.seifertBandWidthValue = document.getElementById('seifert-band-width-value');
    refs.seifertSurfaceCard = document.getElementById('seifert-surface-card');
    refs.seifertStats = {
      pieces: document.getElementById('seifert-piece-count'),
      components: document.getElementById('seifert-component-count'),
      connected: document.getElementById('seifert-connected'),
      boundary: document.getElementById('seifert-boundary-count'),
      openEnds: document.getElementById('seifert-open-ends'),
      genusEuler: document.getElementById('seifert-genus-euler'),
      boundaryColors: document.getElementById('seifert-boundary-colors')
    };
    refs.wrappedViewRow = document.getElementById('wrapped-view-row');
    refs.wrappedViewMode = document.getElementById('wrapped-view-mode');
    refs.knotStatus = document.getElementById('knot-status');
    refs.knotCard = document.getElementById('knot-card');
    refs.knotNameRow = document.getElementById('knot-name-row');
    refs.knotName = document.getElementById('knot-name');
    refs.knotCodeRow = document.getElementById('knot-code-row');
    refs.knotCodeKind = document.getElementById('knot-code-kind');
    refs.knotCode = document.getElementById('knot-code');
    refs.exportType = document.getElementById('export-type');
    refs.exportFormat = document.getElementById('export-format');
    refs.exportFormatRow = document.getElementById('export-format-row');
    refs.dualGraphCard = document.getElementById('dual-graph-card');
    refs.dualGraphDegenerationsCard = document.getElementById('dual-graph-degenerations-card');
    refs.dualGraphDegenerationsSideHost = document.getElementById('dual-graph-degenerations-side-host');
    refs.dualGraphDegenerationsWideHost = document.getElementById('dual-graph-degenerations-wide-host');
    refs.dualGraphStatus = document.getElementById('dual-graph-status');
    refs.dualGraphStatusText = document.getElementById('dual-graph-status-text');
    refs.dualGraphInvariantsRow = document.getElementById('dual-graph-invariants-row');
    refs.dualGraphInvariants = document.getElementById('dual-graph-invariants');
    refs.dualGraphInvariantToggle = document.getElementById('dual-graph-invariant-toggle');
    refs.dualGraphInvariantPanel = document.getElementById('dual-graph-invariant-panel');
    refs.dualGraphCanvas = document.getElementById('dual-graph-canvas');
    refs.dualGraphCanvasWrap = document.getElementById('dual-graph-canvas-wrap');
    refs.dualGraphViewWrap = document.getElementById('dual-graph-view-wrap');
    refs.dualGraphPlaceholder = document.getElementById('dual-graph-placeholder');
    refs.riemannSurfaceCanvas = document.getElementById('riemann-surface-canvas');
    refs.riemannSurfaceViewWrap = document.getElementById('riemann-surface-view-wrap');
    refs.algebraicCurveCanvas = document.getElementById('algebraic-curve-canvas');
    refs.algebraicCurveViewWrap = document.getElementById('algebraic-curve-view-wrap');
    refs.dualGraphLayoutMethod = document.getElementById('dual-graph-layout-method');
    refs.dualGraphLayoutControls = document.getElementById('dual-graph-layout-controls');
    refs.computeLayout = document.getElementById('compute-layout');
    refs.resetLayout = document.getElementById('reset-layout');
    refs.computeDegenerations = document.getElementById('compute-degenerations');
    refs.exportDegenerations = document.getElementById('export-degenerations');
    refs.toggleDegenerationsWide = document.getElementById('toggle-degenerations-wide');
    refs.dualGraphDegenerationInitialLayout = document.getElementById('dual-graph-degeneration-initial-layout');
    refs.dualGraphDegenerationForce = document.getElementById('dual-graph-degeneration-force');
    refs.emphasizeDegenerations = document.getElementById('emphasize-degenerations');
    refs.dualGraphDegenerationsStatus = document.getElementById('dual-graph-degenerations-status');
    refs.dualGraphDegenerationsGrid = document.getElementById('dual-graph-degenerations-grid');
    refs.exportDualGraph = document.getElementById('export-dual-graph');
    refs.showDualGraphCanvas = document.getElementById('show-dual-graph-canvas');
    refs.showRiemannSurfaceCanvas = document.getElementById('show-riemann-surface-canvas');
    refs.showAlgebraicCurveCanvas = document.getElementById('show-algebraic-curve-canvas');
    refs.dualGraphViewButtons = Array.from(document.querySelectorAll('[data-dual-graph-view]'));
    refs.showRiemannDebugCircles = document.getElementById('show-riemann-debug-circles');
    refs.showRiemannBezierCurve = document.getElementById('show-riemann-bezier-curve');
    refs.riemannNodeRadiusInputs = Array.from(document.querySelectorAll('[data-riemann-node-radius]'));
    refs.riemannNodeRadiusOutputs = Array.from(document.querySelectorAll('[data-riemann-node-radius-value]'));
    refs.riemannNodePositionInputs = Array.from(document.querySelectorAll('[data-riemann-node-position]'));
    refs.riemannNodePositionOutputs = Array.from(document.querySelectorAll('[data-riemann-node-position-value]'));
    refs.riemannLoopTangentScaleInputs = Array.from(document.querySelectorAll('[data-riemann-loop-tangent-scale]'));
    refs.riemannLoopTangentScaleOutputs = Array.from(document.querySelectorAll('[data-riemann-loop-tangent-scale-value]'));
    refs.tilePalette = document.getElementById('tile-palette');
    refs.importInput = document.getElementById('import-input');
    refs.importCatalog = document.getElementById('import-catalog');
    refs.importPresetSelect = document.getElementById('import-preset-select');
    refs.loadImportPreset = document.getElementById('load-import-preset');
    refs.dualGraphPresetControls = document.getElementById('dual-graph-preset-controls');
    refs.dualGraphPresetGenus = document.getElementById('dual-graph-preset-genus');
    refs.dualGraphPresetMarkings = document.getElementById('dual-graph-preset-markings');
    refs.exportCard = document.getElementById('export-card');
    refs.exportOut = document.getElementById('export-out');
    refs.importExport = document.getElementById('import-export');
    refs.inputPanels = Array.from(document.querySelectorAll('[data-input-panel]'));

    refs.out = {
      cardLabel: document.getElementById('statistics-card-label'),
      tilesRow: document.getElementById('out-tiles-row'),
      openEndsRow: document.getElementById('out-open-ends-row'),
      boundaryComponentsRow: document.getElementById('out-boundary-components-row'),
      orientableRow: document.getElementById('out-orientable-row'),
      componentsRow: document.getElementById('out-components-row'),
      surfaceTypeRow: document.getElementById('out-surface-type-row'),
      genusRow: document.getElementById('out-genus-row'),
      cuspsRow: document.getElementById('out-cusps-row'),
      tilesLabel: document.getElementById('out-tiles-label'),
      openEndsLabel: document.getElementById('out-open-ends-label'),
      boundaryComponentsLabel: document.getElementById('out-boundary-components-label'),
      orientableLabel: document.getElementById('out-orientable-label'),
      componentsLabel: document.getElementById('out-components-label'),
      genusLabel: document.getElementById('out-genus-label'),
      tiles: document.getElementById('out-tiles'),
      openEnds: document.getElementById('out-open-ends'),
      boundaryComponents: document.getElementById('out-boundary-components'),
      orientable: document.getElementById('out-orientable'),
      components: document.getElementById('out-components'),
      surfaceType: document.getElementById('out-surface-type'),
      genus: document.getElementById('out-genus'),
      cusps: document.getElementById('out-cusps')
    };
  }

  function syncBoardInputBounds() {
    [refs.gridRows, refs.gridCols].forEach((input) => {
      if (!input) return;
      input.min = String(MIN_BOARD);
      input.max = String(MAX_BOARD);
    });
  }

  function bindControls() {
    refs.gridRows.addEventListener('change', () => generateFromControls());
    refs.gridCols.addEventListener('change', () => generateFromControls());
    refs.diagramType.addEventListener('change', () => {
      setDiagramType(refs.diagramType.value);
    });
    refs.inputMode.addEventListener('change', () => {
      setInputMode(refs.inputMode.value);
    });
    refs.latticeSelect.addEventListener('change', () => generateFromControls());
    if (refs.boundaryMode) refs.boundaryMode.addEventListener('change', () => generateFromControls());
    if (refs.wrapBoard) refs.wrapBoard.addEventListener('change', () => generateFromControls());
    refs.editMode.addEventListener('change', () => {
      state.editMode = normalizeEditMode(refs.editMode.value);
      refreshExport();
    });
    refs.drawAction.addEventListener('change', () => {
      state.drawAction = normalizeDrawAction(refs.drawAction.value);
      cancelDrawGesture(false);
      clearDrawPreviewHit(false);
      state.hoverIndex = -1;
      updateDrawModeControls();
      updateReport(false);
      refreshExport();
    });
    if (refs.backgroundAction) {
      refs.backgroundAction.addEventListener('change', () => {
        state.backgroundAction = normalizeBackgroundAction(refs.backgroundAction.value);
        if (spaceView.session) return spaceView.session.choose(state.backgroundAction);
        refs.backgroundAction.value = state.backgroundAction;
        state.hoverIndex = -1;
        state.backgroundHoverEdge = null;
        state.backgroundHoverCusp = null;
        clearGluedBoundaryHover();
        if (!isBackgroundGlueAction()) clearPendingGlueEdge();
        syncBackgroundModeControls();
        syncMainCanvasCursor();
        updateReport(false);
      });
    }
    if (refs.backgroundMultiEdges) {
      refs.backgroundMultiEdges.addEventListener('change', () => {
        state.backgroundMultiEdges = refs.backgroundMultiEdges.checked;
        clearPendingGlueEdge();
        syncBackgroundModeControls();
        updateReport(false);
      });
    }
    if (refs.backgroundChainLength) {
      refs.backgroundChainLength.addEventListener('change', () => {
        state.backgroundChainLength = normalizeBackgroundChainLength(refs.backgroundChainLength.value);
        rebuildPendingGlueChainsFromSettings();
        syncBackgroundModeControls();
        updateReport(false);
      });
    }
    if (refs.backgroundChainReversed) {
      refs.backgroundChainReversed.addEventListener('change', () => {
        state.backgroundChainReversed = !!refs.backgroundChainReversed.checked;
        setActivePendingGlueChainReversed(state.backgroundChainReversed);
        rebuildPendingGlueChainsFromSettings();
        syncBackgroundModeControls();
        updateReport(false);
      });
    }
    if (refs.backgroundBeginSecondChain) {
      refs.backgroundBeginSecondChain.addEventListener('click', beginSecondGlueBoundaryChain);
    }
    for (const id of ['background-billiard-place', 'cover-place']) {
      document.getElementById(id).addEventListener('click', () => {
        spaceView.showBoard();
        spaceView.session.choose('billiard', { placing: true });
      });
    }
    refs.backgroundBilliardRestart.addEventListener('click', () => restartBackgroundBilliardFromLaunch(true));
    if (refs.backgroundMetricToggle) {
      refs.backgroundMetricToggle.addEventListener('change', event => setBackgroundMetric(event.target.value));
    }
    if (refs.hyperbolicMetricSolver) {
      refs.hyperbolicMetricSolver.addEventListener('change', () => {
        state.hyperbolicMetricMethod = refs.hyperbolicMetricSolver.value === 'fem' ? 'fem' : 'discrete';
        restartBackgroundBilliardFromLaunch();
        if (state.backgroundMetric !== 'flat') requestHyperbolicMetric(true);
        syncHyperbolicMetricControls();
      });
    }
    if (refs.hyperbolicMetricRefinement) {
      refs.hyperbolicMetricRefinement.addEventListener('change', () => {
        const value = refs.hyperbolicMetricRefinement.value;
        state.hyperbolicMetricRefinement = value === 'auto' ? 'auto' : String(clampInt(value, 1, 4, 2));
        restartBackgroundBilliardFromLaunch();
        if (state.backgroundMetric !== 'flat') requestHyperbolicMetric(true);
        syncHyperbolicMetricControls();
      });
    }
    if (refs.hyperbolicMetricHeatmap) {
      refs.hyperbolicMetricHeatmap.addEventListener('change', () => {
        state.hyperbolicMetricHeatmap = ['scale', 'residual'].includes(refs.hyperbolicMetricHeatmap.value)
          ? refs.hyperbolicMetricHeatmap.value
          : 'off';
        syncHyperbolicMetricControls();
        draw(analyze());
      });
    }
    if (refs.backgroundBilliardPlay) {
      refs.backgroundBilliardPlay.addEventListener('click', toggleBackgroundBilliardPlayback);
    }
    if (refs.backgroundBilliardClear) {
      refs.backgroundBilliardClear.addEventListener('click', () => clearBackgroundBilliard(true));
    }
    if (refs.backgroundBilliardSpeed) {
      refs.backgroundBilliardSpeed.addEventListener('input', () => {
        state.backgroundBilliardSpeed = normalizeBackgroundBilliardSpeed(refs.backgroundBilliardSpeed.value);
        syncBackgroundBilliardControls();
        publishBall();
        refreshExport();
      });
    }
    refs.billiardTrail = document.getElementById('background-billiard-trail');
    refs.billiardTrail.addEventListener('input', () => {
      state.backgroundBilliardTrailLength = normalizeBackgroundBilliardTrailLength(refs.billiardTrail.value);
      trimBackgroundBilliardTrail();
      publishBall();
    });
    refs.computeHomology.addEventListener('click', requestBackgroundHomology);
    refs.showHomology.addEventListener('change', () => {
      loopState().show = refs.showHomology.checked;
      loopState().hover = null;
      redrawLoops();
      animateLoops();
    });
    refs.relaxHomologyCords.addEventListener('click', () => {
      toggleRelax();
      redrawLoops();
      animateLoops();
    });
    refs.drawHomologyLoop.addEventListener('click', () => {
      if (!loopState().drawing) {
        spaceView.showBoard();
        spaceView.session.choose('loops');
      }
      startLoopDrawing(!loopState().drawing);
    });
    if (refs.backgroundCuspMarkerScale) {
      refs.backgroundCuspMarkerScale.addEventListener('input', () => {
        state.backgroundCuspMarkerScale = normalizeBackgroundCuspMarkerScale(refs.backgroundCuspMarkerScale.value);
        syncBackgroundModeControls();
        updateReport(false);
      });
    }
    if (refs.halfEdgeLabelStyle) {
      refs.halfEdgeLabelStyle.addEventListener('change', () => {
        state.halfEdgeLabelStyle = normalizeHalfEdgeLabelStyle(refs.halfEdgeLabelStyle.value);
        refs.halfEdgeLabelStyle.value = state.halfEdgeLabelStyle;
        refreshExport();
      });
    }
    if (refs.randomHalfEdgeLabels) {
      refs.randomHalfEdgeLabels.addEventListener('click', randomizeHalfEdgeDecorations);
    }
    if (refs.clearDecorations) {
      refs.clearDecorations.addEventListener('click', clearSelectedDecorations);
    }
    if (refs.clearVertexDecorations) {
      refs.clearVertexDecorations.addEventListener('change', () => {
        state.clearVertexDecorations = refs.clearVertexDecorations.checked;
        refreshExport();
      });
    }
    if (refs.clearHalfEdgeDecorations) {
      refs.clearHalfEdgeDecorations.addEventListener('change', () => {
        state.clearHalfEdgeDecorations = refs.clearHalfEdgeDecorations.checked;
        refreshExport();
      });
    }

    document.getElementById('clear-board').addEventListener('click', clearBoard);
    document.getElementById('generate-import').addEventListener('click', generateFromImport);
    if (refs.loadImportPreset) refs.loadImportPreset.addEventListener('click', loadSelectedImportPreset);
    if (refs.importCatalog) refs.importCatalog.addEventListener('change', syncImportPresetControls);
    if (refs.importPresetSelect) {
      refs.importPresetSelect.addEventListener('change', syncImportPresetControls);
    }
    refs.applyPick.addEventListener('click', applyPickedComponent);
    if (refs.exportType) {
      refs.exportType.addEventListener('change', () => {
        syncExportControls();
        refreshExport();
      });
    }
    if (refs.exportFormat) {
      refs.exportFormat.addEventListener('change', () => {
        syncExportControls();
        refreshExport();
      });
    }
    if (refs.importExport) refs.importExport.addEventListener('click', importExportText);
    document.getElementById('refresh-export').addEventListener('click', () => refreshExport({ manual: true }));
    document.getElementById('copy-export').addEventListener('click', copyExport);

    refs.showErrors.addEventListener('change', () => {
      state.showErrors = refs.showErrors.checked;
      updateReport(false);
    });
    refs.showCoords.addEventListener('change', () => {
      state.showCoords = refs.showCoords.checked;
      updateReport(false);
    });
    if (refs.showGlueFlaps) {
      refs.showGlueFlaps.addEventListener('change', () => {
        state.showGlueFlaps = refs.showGlueFlaps.checked;
        state.gluedHover = null;
        updateDisplayControls();
        updateReport(false);
        refreshExport();
      });
    }
    if (refs.glueFlapTargetOnHover) {
      refs.glueFlapTargetOnHover.addEventListener('change', () => {
        state.glueFlapTargetOnHover = refs.glueFlapTargetOnHover.checked;
        state.gluedHover = null;
        updateReport(false);
        refreshExport();
      });
    }
    refs.colorComponents.addEventListener('change', () => {
      state.colorComponents = refs.colorComponents.checked;
      if (state.colorComponents) state.componentColors = [];
      updateReport(false);
      refreshExport();
    });
    refs.displayPick.addEventListener('change', () => {
      state.displayPick = refs.displayPick.checked;
      if (!isPickDisplayActive()) state.pickHoverHit = null;
      if (state.displayPick) {
        beginDisplayPickCapture();
      } else {
        finishDisplayPickCapture(true);
      }
      refreshExport();
    });
    if (refs.showCusps) {
      refs.showCusps.addEventListener('change', () => {
        state.showCusps = refs.showCusps.checked;
        if (!shouldShowBackgroundCusps()) {
          state.backgroundHoverCusp = null;
          state.selectedBackgroundCusp = null;
        }
        updateReport(false);
        refreshExport();
      });
    }
    if (refs.showSeifertSurface) {
      refs.showSeifertSurface.addEventListener('click', () => {
        state.showSeifertSurface = !state.showSeifertSurface;
        syncSeifertSurfaceControls();
        updateReport(false);
      });
    }
    if (refs.showSeifertBackground) {
      refs.showSeifertBackground.addEventListener('change', () => {
        state.showSeifertBackground = refs.showSeifertBackground.checked;
        syncSeifertSurfaceControls();
        updateReport(false);
      });
    }
    if (refs.colorSeifertBoundaries) {
      refs.colorSeifertBoundaries.addEventListener('change', () => {
        state.colorSeifertBoundaries = refs.colorSeifertBoundaries.checked;
        syncSeifertSurfaceControls();
        updateReport(false);
      });
    }
    if (refs.seifertSurfaceColor) {
      refs.seifertSurfaceColor.addEventListener('input', () => {
        state.seifertSurfaceColor = normalizeSeifertSurfaceColor(refs.seifertSurfaceColor.value);
        syncSeifertSurfaceControls();
        updateReport(false);
      });
      refs.seifertSurfaceColor.addEventListener('change', () => {
        state.seifertSurfaceColor = normalizeSeifertSurfaceColor(refs.seifertSurfaceColor.value);
        syncSeifertSurfaceControls();
        updateReport(false);
      });
    }
    if (refs.seifertBandWidth) {
      refs.seifertBandWidth.addEventListener('input', () => {
        state.seifertBandWidth = normalizeSeifertBandWidth(refs.seifertBandWidth.value);
        syncSeifertSurfaceControls();
        updateReport(false);
      });
    }
    document.querySelectorAll('[data-color-target]').forEach((button) => {
      button.addEventListener('click', () => {
        const input = document.getElementById(button.dataset.colorTarget || '');
        if (!input) return;
        input.value = normalizeSeifertSurfaceColor(button.dataset.colorValue, input.value);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
    refs.wrappedViewMode.addEventListener('change', () => {
      state.wrappedViewMode = refs.wrappedViewMode.value === 'single' ? 'single' : 'periodic';
      normalizeViewOffset();
      updateReport(false);
    });
    refs.knotCodeKind.addEventListener('change', () => {
      state.knotCodeKind = normalizeKnotCodeKind(refs.knotCodeKind.value);
      updateKnotCard(analyze());
      refreshExport();
    });
    if (refs.dualGraphLayoutMethod) {
      refs.dualGraphLayoutMethod.addEventListener('change', () => {
        setDualGraphLayoutMethod(refs.dualGraphLayoutMethod.value);
      });
    }
    if (refs.computeLayout) {
      refs.computeLayout.addEventListener('click', () => {
        if (!state.dualGraphData || !(state.showDualGraphCanvas || state.showRiemannSurfaceCanvas)) return;
        runSelectedDualGraphLayout();
      });
    }
    if (refs.computeDegenerations) {
      refs.computeDegenerations.addEventListener('click', computeAndRenderDualGraphDegenerations);
    }
    if (refs.exportDegenerations) {
      refs.exportDegenerations.addEventListener('click', exportDualGraphDegenerations);
    }
    if (refs.toggleDegenerationsWide) {
      refs.toggleDegenerationsWide.addEventListener('click', () => {
        setDualGraphDegenerationsWide(!state.dualGraphDegenerationsWide);
      });
    }
    if (refs.dualGraphDegenerationInitialLayout) {
      refs.dualGraphDegenerationInitialLayout.addEventListener('change', () => {
        state.dualGraphDegenerationInitialLayout = normalizeDualGraphDegenerationInitialLayout(refs.dualGraphDegenerationInitialLayout.value);
        refs.dualGraphDegenerationInitialLayout.value = state.dualGraphDegenerationInitialLayout;
        state.dualGraphDegenerationLayouts = new Map();
        renderDualGraphDegenerationChart({ runInitialForce: true });
        refreshExport();
      });
    }
    if (refs.dualGraphDegenerationForce) {
      refs.dualGraphDegenerationForce.addEventListener('change', () => {
        state.dualGraphDegenerationForceEnabled = refs.dualGraphDegenerationForce.checked;
        if (state.dualGraphDegenerationForceEnabled) {
          runInitialDualGraphDegenerationForce();
        } else {
          clearDualGraphDegenerationAnimations();
          renderDualGraphDegenerationChart({ skipInitialForce: true });
        }
        refreshExport();
      });
    }
    if (refs.emphasizeDegenerations) {
      refs.emphasizeDegenerations.addEventListener('change', () => {
        state.emphasizeDegenerations = refs.emphasizeDegenerations.checked;
        syncDualGraphDegenerationEmphasisControls();
        repaintDualGraphDegenerationCanvases();
        refreshExport();
      });
    }
    if (refs.resetLayout) {
      refs.resetLayout.addEventListener('click', () => {
        state.dualGraphAnimating = false;
        state.dualGraphDragging = null;
        state.dualGraphLayout = null;
        syncDualGraphLayoutControls();
        updateReport(false);
      });
    }
    if (refs.exportDualGraph) {
      refs.exportDualGraph.addEventListener('click', exportDualGraphFromVisualization);
    }
    if (refs.dualGraphInvariantToggle) {
      refs.dualGraphInvariantToggle.addEventListener('click', () => {
        state.dualGraphInvariantsExpanded = !state.dualGraphInvariantsExpanded;
        syncDualGraphInvariantVisibility();
      });
    }
    if (refs.showDualGraphCanvas) {
      refs.showDualGraphCanvas.addEventListener('change', () => {
        state.showDualGraphCanvas = refs.showDualGraphCanvas.checked;
        syncDualGraphCanvasVisibility();
        if (state.dualGraphData) renderVisibleDualGraphVisualizations(state.dualGraphData);
      });
    }
    if (refs.showRiemannSurfaceCanvas) {
      refs.showRiemannSurfaceCanvas.addEventListener('change', () => {
        state.showRiemannSurfaceCanvas = refs.showRiemannSurfaceCanvas.checked;
        syncDualGraphCanvasVisibility();
        if (state.dualGraphData) renderVisibleDualGraphVisualizations(state.dualGraphData);
      });
    }
    if (refs.showAlgebraicCurveCanvas) {
      refs.showAlgebraicCurveCanvas.addEventListener('change', () => {
        state.showAlgebraicCurveCanvas = refs.showAlgebraicCurveCanvas.checked;
        syncDualGraphCanvasVisibility();
        if (state.dualGraphData) renderVisibleDualGraphVisualizations(state.dualGraphData);
      });
    }
    if (refs.dualGraphViewButtons) {
      refs.dualGraphViewButtons.forEach((button) => {
        button.addEventListener('click', () => {
          toggleDualGraphVisualizationView(button.dataset.dualGraphView);
        });
      });
    }
    if (refs.riemannNodeRadiusInputs) {
      refs.riemannNodeRadiusInputs.forEach((input) => {
        input.addEventListener('input', () => {
          const index = Number(input.dataset.riemannNodeRadius);
          if (!Number.isInteger(index) || index < 0 || index >= DEFAULT_RIEMANN_NODE_RADII.length) return;
          state.riemannNodeRadii[index] = normalizeRiemannNodeRadiusInput(input.value, DEFAULT_RIEMANN_NODE_RADII[index]);
          syncRiemannNodeControls();
          if (state.dualGraphData && state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(state.dualGraphData);
        });
      });
    }
    if (refs.riemannNodePositionInputs) {
      refs.riemannNodePositionInputs.forEach((input) => {
        input.addEventListener('input', () => {
          const index = Number(input.dataset.riemannNodePosition);
          if (!Number.isInteger(index) || index <= 0 || index >= RIEMANN_LOOP_PASS_INDEX) return;
          state.riemannLoopNodePositions[index] = normalizeRiemannLoopNodePositionInput(input.value, DEFAULT_RIEMANN_LOOP_NODE_POSITIONS[index]);
          normalizeRiemannLoopNodePositions();
          syncRiemannNodeControls();
          if (state.dualGraphData && state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(state.dualGraphData);
        });
      });
    }
    if (refs.riemannLoopTangentScaleInputs) {
      refs.riemannLoopTangentScaleInputs.forEach((input) => {
        input.addEventListener('input', () => {
          state.riemannLoopTangentScale = normalizeRiemannLoopTangentScaleInput(Number(input.value) / 100);
          syncRiemannNodeControls();
          if (state.dualGraphData && state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(state.dualGraphData);
        });
      });
    }
    if (refs.showRiemannDebugCircles) {
      refs.showRiemannDebugCircles.addEventListener('change', () => {
        state.showRiemannDebugCircles = refs.showRiemannDebugCircles.checked;
        if (state.dualGraphData && state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(state.dualGraphData);
      });
    }
    if (refs.showRiemannBezierCurve) {
      refs.showRiemannBezierCurve.addEventListener('change', () => {
        state.showRiemannBezierCurve = refs.showRiemannBezierCurve.checked;
        if (state.dualGraphData && state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(state.dualGraphData);
      });
    }
    if (refs.riemannSurfaceCanvas) {
      refs.riemannSurfaceCanvas.addEventListener('pointerdown', handleRiemannSurfacePointerDown);
      bindTouchFallback(refs.riemannSurfaceCanvas, {
        touchstart: handleRiemannSurfacePointerDown
      });
    }
    if (refs.dualGraphCanvas) {
      refs.dualGraphCanvas.addEventListener('pointerdown', handleDualGraphPointerDown);
      refs.dualGraphCanvas.addEventListener('pointermove', handleDualGraphPointerMove);
      refs.dualGraphCanvas.addEventListener('pointerup', handleDualGraphPointerUp);
      refs.dualGraphCanvas.addEventListener('pointercancel', handleDualGraphPointerUp);
    }
    window.addEventListener('resize', debounce(() => {
      const oldGeometry = geometry;
      resizeCanvas();
      remapBackgroundBilliardAfterResize(oldGeometry);
      normalizeViewOffset();
      syncDualGraphDegenerationWidePlacement();
      if (window.CalculatorCards) window.CalculatorCards.syncWideCards(document);
      layoutTilePalette();
      draw(analyze());
    }, 80));

    bindPalette();
  }

  function setInputMode(mode, options = {}) {
    state.inputMode = normalizeInputMode(mode);
    if (state.inputMode !== 'background') state.backgroundReturnInputMode = state.inputMode;
    refs.inputMode.value = state.inputMode;
    clearDecorationClickTimer();
    state.hoverIndex = -1;
    state.drawPreviewHit = null;
    state.pickHoverHit = null;
    state.decorationHoverHit = null;
    state.backgroundHoverEdge = null;
    state.backgroundHoverCusp = null;
    clearGluedBoundaryHover();
    if (state.inputMode !== 'background') clearPendingGlueEdge();
    if (state.inputMode !== 'background') stopBackgroundBilliard(false);
    syncMainCanvasCursor();
    if (state.inputMode !== 'pick' && !state.displayPick && options.clearPick !== false) {
      state.pickedComponent = null;
      state.pickedAnchor = null;
    }
    clearEditorDrag();
    cancelDrawGesture();
    if (isTilingMode()) renderTilePalette();
    updateInputModePanels();
    if (isTilingMode()) layoutTilePalette();
    syncImportPresetControls();
    updateDrawModeControls();
    syncBackgroundModeControls();
    updateInputModePanels();
    updateInputModeLock();
    updateReport(false);
  }

  function setDiagramType(type) {
    const nextType = normalizeDiagramType(type);
    if (nextType === state.diagramType) {
      syncAllInputs(state.rows, state.cols, state.lattice, state.boundaryMode);
      renderTilePalette();
      updateReport(false);
      return;
    }

    clearEditorDrag();
    cancelDrawGesture(false);
    clearDecorationClickTimer();

    // Check if switching from dual to link and there are vertex tiles
    if (state.diagramType === 'dual' && nextType === 'link') {
      const hasVertices = state.tiles.some(tile => isVertexTileValue(tile));
      if (hasVertices) {
        const confirmed = confirm('All the vertex tiles will be removed. Continue?');
        if (!confirmed) {
          // User cancelled, restore the select value
          refs.diagramType.value = state.diagramType;
          return;
        }
        // Remove only vertex tiles, preserve others
        state.tiles = state.tiles.map(tile => isVertexTileValue(tile) ? null : tile);
      }
    }

    state.diagramType = nextType;
    state.drawAction = normalizeDrawAction();
    state.editMode = 'rotate';
    if (!isDualGraph()) {
      state.vertexDecorations = {};
      state.halfEdgeDecorations = {};
      state.standardDualGraphInput = null;
      if (state.inputMode === 'decoration') state.inputMode = 'draw';
    }
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
    state.selectedTile = null;
    state.selectedPaletteId = '';
    state.componentColors = [];
    state.edits += 1;
    syncAllInputs(state.rows, state.cols, state.lattice, state.boundaryMode);
    renderTilePalette();
    updateReport(false);
  }

  function bindPalette() {
    renderTilePalette();
  }

  function paletteCanvasSizeForLattice(lattice = getLattice()) {
    const height = 64;
    if (lattice.shape === 'hex') {
      return { width: Math.round(height * Math.sqrt(3) / 2), height };
    }
    return { width: height, height };
  }

  function setupPaletteSwatchPreview(button, canvas) {
    const lattice = getLattice();
    button.dataset.latticeShape = lattice.shape === 'hex' ? 'hex' : 'square';
    const size = paletteCanvasSizeForLattice(lattice);
    canvas.width = size.width;
    canvas.height = size.height;
  }

  function renderTilePalette() {
    if (!refs.tilePalette) return;
    if (!isTilingMode()) return;
    refs.tilePalette.textContent = '';
    const entries = getTilePreferences();
    const selectedEntry = entries.find((entry) => entry.id === state.selectedPaletteId);
    if (!selectedEntry) {
      state.selectedTile = null;
      state.selectedPaletteId = '';
    } else {
      state.selectedTile = cloneTile(selectedEntry.tile);
    }

    entries.forEach((entry) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tile-swatch';
      button.title = entry.label;
      button.setAttribute('aria-label', entry.label);
      button.dataset.tile = JSON.stringify(entry.tile);
      button.dataset.paletteId = entry.id;
      if (entry.id === state.selectedPaletteId) button.classList.add('active');

      const canvas = document.createElement('canvas');
      setupPaletteSwatchPreview(button, canvas);
      button.appendChild(canvas);
      refs.tilePalette.appendChild(button);
      drawTilePreview(canvas, entry.tile);

      button.addEventListener('click', () => selectPaletteTile(entry));
      button.addEventListener('pointerdown', (event) => beginPaletteDrag(event, entry));
    });
    layoutTilePalette();
  }

  function layoutTilePalette() {
    layoutTessellatedPalette(refs.tilePalette);
  }

  function layoutTessellatedPalette(palette) {
    if (!palette) return;
    const buttons = Array.from(palette.querySelectorAll('.tile-swatch'));
    if (!buttons.length) {
      palette.style.height = '0px';
      return;
    }
    const availableWidth = palette.clientWidth || palette.getBoundingClientRect().width || 0;
    if (availableWidth <= 0) return;
    const lattice = getLattice();
    const shape = lattice.shape === 'hex' ? 'hex' : 'square';
    palette.dataset.latticeShape = shape;
    if (shape === 'square') {
      const size = TESSELLATED_PALETTE_SQUARE_SIZE;
      const gap = TESSELLATED_PALETTE_SQUARE_GAP;
      const step = size + gap;
      const columns = Math.max(1, Math.floor((availableWidth + gap) / step));
      buttons.forEach((button, index) => {
        const row = Math.floor(index / columns);
        const col = index % columns;
        button.style.left = `${col * step}px`;
        button.style.top = `${row * step}px`;
      });
      const rows = Math.ceil(buttons.length / columns);
      palette.style.height = `${Math.ceil(rows * size + Math.max(0, rows - 1) * gap)}px`;
      return;
    }
    const hexWidth = TESSELLATED_PALETTE_HEX_WIDTH;
    const hexHeight = TESSELLATED_PALETTE_HEX_HEIGHT;
    const gap = TESSELLATED_PALETTE_HEX_GAP;
    const colStep = hexWidth + gap;
    const rowStep = hexHeight * 0.75 + gap;
    const columns = Math.max(1, Math.floor((availableWidth - hexWidth * 1.5) / colStep) + 1);
    buttons.forEach((button, index) => {
      const row = Math.floor(index / columns);
      const col = index % columns;
      const left = col * colStep + (row % 2 ? hexWidth * 0.5 : 0);
      const top = row * rowStep;
      button.style.left = `${left}px`;
      button.style.top = `${top}px`;
    });
    const rows = Math.ceil(buttons.length / columns);
    palette.style.height = `${Math.ceil((rows - 1) * rowStep + hexHeight)}px`;
  }

  function getTilePreferences() {
    const lattice = getLattice();
    return generateTilePreferences(lattice);
  }

  function selectPaletteTile(entry) {
    if (!isTilingMode()) return;
    state.selectedTile = cloneTile(entry.tile);
    state.selectedPaletteId = entry.id;
    refs.tilePalette.querySelectorAll('.tile-swatch').forEach((button) => {
      button.classList.toggle('active', button.dataset.paletteId === entry.id);
    });
  }

  function updateSelectedTileFromPalette() {
    if (!state.selectedPaletteId) return;
    const entry = getTilePreferences().find((item) => item.id === state.selectedPaletteId);
    state.selectedTile = entry ? cloneTile(entry.tile) : null;
  }

  function beginPaletteDrag(event, entry) {
    if (!isTilingMode()) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch (_) {}
    selectPaletteTile(entry);
    state.drag = {
      type: 'palette',
      tile: cloneTile(entry.tile),
      active: false
    };
    const startX = event.clientX;
    const startY = event.clientY;

    const onMove = (moveEvent) => {
      if (state.drag && !state.drag.active) {
        if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 4) return;
        state.drag.active = true;
        startTileDragGhost(moveEvent.clientX, moveEvent.clientY, state.drag.tile, event.currentTarget);
      }
      moveTileDragGhost(moveEvent.clientX, moveEvent.clientY);
      updateDragPreview(moveEvent.clientX, moveEvent.clientY);
    };
    const onUp = (upEvent) => {
      try { event.currentTarget.releasePointerCapture(event.pointerId); } catch (_) {}
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (state.drag && state.drag.active && isOverCanvas(upEvent.clientX, upEvent.clientY)) {
        const hit = hitTest(upEvent.clientX, upEvent.clientY);
        if (hit >= 0) placeTile(hit, state.drag ? state.drag.tile : entry.tile);
      }
      clearEditorDrag();
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    event.preventDefault();
  }

  function bindCards() {
    if (window.CalculatorCards) {
      window.CalculatorCards.init({
        side: '.side',
        wideAvailable: (card) => {
          if (card.id === 'dual-graph-degenerations-card') return isDualGraph();
          return true;
        }
      });
      return;
    }
    document.querySelectorAll('.card-head').forEach((head) => {
      head.addEventListener('click', (event) => {
        if (Date.now() < suppressCardToggleUntil) return;
        if (event.target.closest('button,input,select,textarea,a')) return;
        const card = head.closest('.card');
        if (card) card.classList.toggle('collapsed');
      });
    });

    const side = document.querySelector('.side');
    let dragCard = null;
    let placeholder = null;
    let pointerId = null;
    let startY = 0;
    let cardTop = 0;
    let cardLeft = 0;
    let cardWidth = 0;
    let cardHeight = 0;
    let ghost = null;
    let ghostOffsetY = 0;
    let dragging = false;
    const pointerOptions = { passive: false };

    side.addEventListener('pointerdown', (event) => {
      const handle = event.target.closest('.drag-handle');
      if (!handle) return;
      event.preventDefault();
      event.stopPropagation();
      const card = handle.closest('.card');
      if (!card) return;
      dragCard = card;
      pointerId = event.pointerId;
      startY = event.clientY;
      const rect = card.getBoundingClientRect();
      cardTop = rect.top;
      cardLeft = rect.left;
      cardWidth = rect.width;
      cardHeight = rect.height;
      ghostOffsetY = startY - cardTop;
      dragging = false;
      if (handle.setPointerCapture) {
        try { handle.setPointerCapture(pointerId); } catch (_) {}
      }
      document.addEventListener('pointermove', handleCardDragMove, pointerOptions);
      document.addEventListener('pointerup', finishCardDrag, pointerOptions);
      document.addEventListener('pointercancel', finishCardDrag, pointerOptions);
    }, pointerOptions);

    function handleCardDragMove(event) {
      if (!dragCard || event.pointerId !== pointerId) return;
      event.preventDefault();
      if (!dragging && Math.abs(event.clientY - startY) < 6) return;
      if (!dragging) {
        dragging = true;
        suppressCardToggleUntil = Date.now() + 500;
        document.body.classList.add('card-dragging');
        dragCard.classList.add('dragging');
        placeholder = document.createElement('div');
        placeholder.id = 'dnd-placeholder';
        placeholder.style.cssText = `height:${cardHeight}px;border:2px dashed var(--accent);border-radius:4px;background:var(--ws-accent-tint, rgba(61,107,79,0.06));box-sizing:border-box;transition:height 0.15s;`;
        dragCard.parentElement.insertBefore(placeholder, dragCard);
        ghost = dragCard.cloneNode(true);
        ghost.id = 'dnd-ghost';
        Object.assign(ghost.style, {
          position: 'fixed',
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
          top: `${event.clientY - ghostOffsetY}px`,
          zIndex: 9999,
          pointerEvents: 'none',
          opacity: '0.88',
          boxShadow: '0 8px 32px var(--ws-shadow, rgba(0,0,0,0.22))',
          borderRadius: '4px',
          transition: 'none',
          touchAction: 'none'
        });
        document.body.appendChild(ghost);
        dragCard.style.display = 'none';
      }
      if (ghost) ghost.style.top = `${event.clientY - ghostOffsetY}px`;
      const after = getCardAfterPointer(side, event.clientY, dragCard, placeholder);
      if (after) side.insertBefore(placeholder, after);
      else side.appendChild(placeholder);
    }

    function finishCardDrag(event) {
      if (!dragCard || (event && event.pointerId !== pointerId)) return;
      if (event) event.preventDefault();
      document.removeEventListener('pointermove', handleCardDragMove, pointerOptions);
      document.removeEventListener('pointerup', finishCardDrag, pointerOptions);
      document.removeEventListener('pointercancel', finishCardDrag, pointerOptions);
      document.body.classList.remove('card-dragging');
      if (dragging && placeholder) {
        dragCard.style.display = '';
        side.insertBefore(dragCard, placeholder);
        placeholder.remove();
        if (ghost) ghost.remove();
        suppressCardToggleUntil = Date.now() + 500;
      }
      dragCard.classList.remove('dragging');
      dragCard = null;
      placeholder = null;
      ghost = null;
      pointerId = null;
      dragging = false;
    }
  }

  function getCardAfterPointer(side, y, dragCard, placeholder) {
    const cards = [...side.querySelectorAll('.card')]
      .filter((card) => card !== dragCard && card !== placeholder);
    return cards.reduce((closest, card) => {
      const box = card.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) return { offset, element: card };
      return closest;
    }, { offset: Number.NEGATIVE_INFINITY, element: null }).element;
  }

  function initCustomTooltips() {
    if (document.body.dataset.customTooltipsReady === '1') return;
    document.body.dataset.customTooltipsReady = '1';

    const tip = document.createElement('div');
    tip.className = 'custom-tooltip';
    tip.setAttribute('role', 'tooltip');
    document.body.appendChild(tip);

    let activeEl = null;

    function placeTooltip(el) {
      const rect = el.getBoundingClientRect();
      const margin = 10;
      const gap = 8;
      tip.style.left = '0px';
      tip.style.top = '0px';
      const tipRect = tip.getBoundingClientRect();
      let left = rect.left + (rect.width / 2) - (tipRect.width / 2);
      left = Math.max(margin, Math.min(left, window.innerWidth - tipRect.width - margin));
      let top = rect.top - tipRect.height - gap;
      if (top < margin) top = rect.bottom + gap;
      top = Math.max(margin, Math.min(top, window.innerHeight - tipRect.height - margin));
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
    }

    function showTooltip(el) {
      const text = el.getAttribute('data-tooltip');
      if (!text) return;
      activeEl = el;
      tip.textContent = text;
      tip.classList.add('visible');
      placeTooltip(el);
    }

    function hideTooltip(el) {
      if (el && activeEl && el !== activeEl) return;
      tip.classList.remove('visible');
      activeEl = null;
    }

    document.addEventListener('pointerenter', (event) => {
      const el = event.target && event.target.closest ? event.target.closest('[data-tooltip]') : null;
      if (el) showTooltip(el);
    }, true);
    document.addEventListener('pointerleave', (event) => {
      const el = event.target && event.target.closest ? event.target.closest('[data-tooltip]') : null;
      if (el) hideTooltip(el);
    }, true);
    document.addEventListener('focusin', (event) => {
      const el = event.target && event.target.closest ? event.target.closest('[data-tooltip]') : null;
      if (el) showTooltip(el);
    });
    document.addEventListener('focusout', (event) => {
      const el = event.target && event.target.closest ? event.target.closest('[data-tooltip]') : null;
      if (el) hideTooltip(el);
    });
    window.addEventListener('scroll', () => {
      if (activeEl) placeTooltip(activeEl);
    }, true);
    window.addEventListener('resize', () => {
      if (activeEl) placeTooltip(activeEl);
    });
  }

  function bindCanvas() {
    refs.canvas.addEventListener('pointerdown', handlePointerDown);
    refs.canvas.addEventListener('pointermove', handlePointerMove);
    refs.canvas.addEventListener('pointerup', handlePointerUp);
    refs.canvas.addEventListener('pointercancel', handlePointerCancel);
    refs.canvas.addEventListener('wheel', handleWheel, { passive: false });
    refs.canvas.addEventListener('dblclick', handleCanvasDoubleClick);
    const disc = refs.homologyDisc;
    disc.addEventListener('pointerdown', beginBackgroundHomologyCordDrag);
    disc.addEventListener('pointermove', moveBackgroundHomologyCordDrag);
    for (const canvas of [disc, refs.canvas]) {
      canvas.addEventListener('lostpointercapture', finishBackgroundHomologyCordDrag);
      canvas.addEventListener('pointerleave', () => {
        if (loopState().drag || !loopState().hover) return;
        loopState().hover = null;
        syncMainCanvasCursor();
        redrawLoops();
      });
    }
    disc.addEventListener('pointerup', finishBackgroundHomologyCordDrag);
    disc.addEventListener('pointercancel', finishBackgroundHomologyCordDrag);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(drawCuspInset).observe(disc);
    refs.canvas.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      if (isDecorationMode()) {
        const halfEdgeHit = halfEdgeDecorationHitTest(event.clientX, event.clientY);
        if (halfEdgeHit) {
          setHalfEdgeDecoration(halfEdgeHit.key, '');
          return;
        }
        const hit = vertexDecorationHitTest(event.clientX, event.clientY);
        if (hit >= 0) changeVertexDecoration(hit, -1);
        return;
      }
      if (state.inputMode === 'draw') {
        // Knot clicks (including right clicks) are resolved on pointerup.
        if (!isDualGraph()) return;
        const hit = hitTest(event.clientX, event.clientY);
        if (state.drawAction === 'edge') toggleVertexTileAtIndex(hit);
        else if (hit >= 0 && !isTileEmpty(state.tiles[hit])) editExistingTile(hit, -1, state.drawAction);
        return;
      }
      if (!isTilingMode()) return;
      const hit = hitTest(event.clientX, event.clientY);
      if (hit >= 0 && tileExists(hit) && !isTileEmpty(state.tiles[hit])) editExistingTile(hit, -1);
    });
    refs.canvas.addEventListener('mouseleave', () => {
      clearDrawPreviewHit(false);
      clearPickHoverHit(false);
      state.hoverIndex = -1;
      state.decorationHoverHit = null;
      state.backgroundHoverEdge = null;
      clearGluedBoundaryHover();
      state.backgroundHoverCusp = null;
      if (state.backgroundBilliard) state.backgroundBilliard.aimPoint = null;
      syncMainCanvasCursor();
      draw(analyze());
    });
    refs.canvas.addEventListener('mousemove', (event) => {
      if (pointerState || state.backgroundAction === 'loops') return;
      const gluedHoverChanged = updateGluedBoundaryHover(event.clientX, event.clientY);
      if (state.inputMode === 'import') {
        if (state.hoverIndex !== -1 || gluedHoverChanged) {
          state.hoverIndex = -1;
          state.decorationHoverHit = null;
          syncMainCanvasCursor();
          draw(analyze());
        }
        return;
      }
      if (state.inputMode === 'background') {
        const previewChanged = clearDrawPreviewHit(false);
        const isBilliard = isBackgroundBilliardAction();
        const cusp = isBilliard ? null : backgroundCuspHitTest(event.clientX, event.clientY);
        const edge = !isBilliard && isBackgroundBoundaryAction()
          ? backgroundEdgeHitTest(event.clientX, event.clientY)
          : null;
        const hit = isBilliard || isBackgroundBoundaryAction()
          ? -1
          : backgroundTileHitIndex(event.clientX, event.clientY);
        const aimChanged = isBilliard ? updateBackgroundBilliardAim(event.clientX, event.clientY, false) : false;
        const edgeChanged = !sameBackgroundEdgeHit(edge, state.backgroundHoverEdge);
        const cuspChanged = !sameBackgroundCuspHit(cusp, state.backgroundHoverCusp);
        if (hit !== state.hoverIndex || edgeChanged || cuspChanged || state.decorationHoverHit || previewChanged || aimChanged || gluedHoverChanged) {
          state.hoverIndex = hit;
          state.backgroundHoverEdge = edge;
          state.backgroundHoverCusp = cusp;
          state.decorationHoverHit = null;
          syncMainCanvasCursor();
          draw(analyze());
        }
        return;
      }
      if (state.inputMode === 'pick') {
        const pickChanged = updatePickHoverFromPoint(event.clientX, event.clientY, false);
        if (state.hoverIndex !== -1 || state.decorationHoverHit || pickChanged || gluedHoverChanged) {
          state.hoverIndex = -1;
          state.decorationHoverHit = null;
          syncMainCanvasCursor();
          draw(analyze());
        }
        return;
      }
      if (isDecorationMode()) {
        const previewChanged = clearDrawPreviewHit(false);
        const hit = decorationHitFromPoint(event.clientX, event.clientY);
        const hoverIndex = hit && hit.type === 'vertex' ? hit.index : -1;
        const hoverChanged = !sameDecorationHit(hit, state.decorationHoverHit);
        if (hoverIndex !== state.hoverIndex || hoverChanged || previewChanged || gluedHoverChanged) {
          state.hoverIndex = hoverIndex;
          state.decorationHoverHit = hit;
          syncMainCanvasCursor();
          draw(analyze());
        }
        return;
      }
      if (state.inputMode === 'draw') {
        if (isDrawGestureAction()) {
          const previewChanged = updateDrawPreviewFromPoint(event.clientX, event.clientY, false);
          if (state.hoverIndex !== -1 || state.decorationHoverHit || previewChanged || gluedHoverChanged) {
            state.hoverIndex = -1;
            state.decorationHoverHit = null;
            syncMainCanvasCursor();
            draw(analyze());
          }
        } else {
          const previewChanged = clearDrawPreviewHit(false);
          const hit = hitTest(event.clientX, event.clientY);
          if (hit !== state.hoverIndex || state.decorationHoverHit || previewChanged || gluedHoverChanged) {
            state.hoverIndex = hit;
            state.decorationHoverHit = null;
            syncMainCanvasCursor();
            draw(analyze());
          }
        }
        return;
      }
      const previewChanged = updateDrawPreviewFromPoint(event.clientX, event.clientY, false);
      const hit = hitTest(event.clientX, event.clientY);
      if (hit !== state.hoverIndex || state.decorationHoverHit || previewChanged || gluedHoverChanged) {
        state.hoverIndex = hit;
        state.decorationHoverHit = null;
        syncMainCanvasCursor();
        draw(analyze());
      }
    });
  }

  function bindTouchFallback(element, handlers) {
    if (!element || !handlers) return;
    const useFallback = !window.PointerEvent || isCoarsePrimaryPointer();
    if (!useFallback) return;
    const activeTouches = new Map();

    const eventOptions = { passive: false };
    Object.keys(handlers).forEach((type) => {
      const handler = handlers[type];
      if (typeof handler !== 'function') return;
      element.addEventListener(type, (event) => {
        const touches = touchesForFallbackEvent(event, activeTouches);
        if (!touches.length) return;
        event.preventDefault();
        touches.forEach((touch) => {
          if (type === 'touchstart') activeTouches.set(touch.identifier, true);
          const pointerEvent = pointerEventFromTouch(event, touch, type, element);
          handler(pointerEvent);
          if (type === 'touchend' || type === 'touchcancel') activeTouches.delete(touch.identifier);
        });
      }, eventOptions);
    });
  }

  function touchesForFallbackEvent(event, activeTouches) {
    const changed = Array.from(event.changedTouches || []);
    if (event.type === 'touchstart') return changed.slice(0, 1);
    const active = changed.filter((touch) => activeTouches.has(touch.identifier));
    if (active.length) return active.slice(0, 1);
    return changed.slice(0, 1);
  }

  function pointerEventFromTouch(sourceEvent, touch, type, element) {
    return {
      clientX: touch.clientX,
      clientY: touch.clientY,
      pageX: touch.pageX,
      pageY: touch.pageY,
      screenX: touch.screenX,
      screenY: touch.screenY,
      button: 0,
      buttons: type === 'touchend' || type === 'touchcancel' ? 0 : 1,
      pointerId: touch.identifier,
      pointerType: 'touch',
      currentTarget: element,
      target: sourceEvent.target,
      preventDefault: () => sourceEvent.preventDefault(),
      stopPropagation: () => sourceEvent.stopPropagation()
    };
  }

  function isCoarsePrimaryPointer() {
    return typeof window.matchMedia === 'function'
      && window.matchMedia('(pointer: coarse)').matches;
  }

  function pointerHitRadius(event, mouseRadius, touchRadius) {
    return event && event.pointerType && event.pointerType !== 'mouse'
      ? touchRadius
      : mouseRadius;
  }

  function generateFromControls() {
    const rows = clampInt(refs.gridRows.value, MIN_BOARD, MAX_BOARD, state.rows);
    const cols = clampInt(refs.gridCols.value, MIN_BOARD, MAX_BOARD, state.cols);
    const latticeName = LATTICES[refs.latticeSelect.value] ? refs.latticeSelect.value : state.lattice;
    const boundaryMode = refs.boundaryMode
      ? normalizeBoundaryMode(refs.boundaryMode.value)
      : normalizeBoundaryMode(!!(refs.wrapBoard && refs.wrapBoard.checked));
    reshapeBoard(rows, cols, latticeName, boundaryMode);
  }

  function createBoard(rows, cols, latticeName, boundaryInput) {
    const boundaryMode = normalizeBoundaryMode(boundaryInput);
    state.rows = rows;
    state.cols = cols;
    state.lattice = LATTICES[latticeName] ? latticeName : 'hexagonal';
    state.boundaryMode = boundaryMode;
    state.wrapped = boundaryMode === 'wrapped';
    if (boundaryMode === 'glued') state.inputMode = 'background';
    state.removedTiles = new Set();
    state.cutEdges = new Set();
    state.gluedEdges = [];
    clearGluedBoundaryHover();
    state.inputHoles = new Set();
    clearPendingGlueEdge();
    state.backgroundChainLength = 1;
    state.backgroundChainReversed = false;
    state.backgroundGlueWarning = '';
    state.backgroundOrientability = null;
    state.edits = 0;
    state.hoverIndex = -1;
    state.backgroundHoverEdge = null;
    state.backgroundHoverCusp = null;
    clearBackgroundBilliard(false);
    state.selectedBackgroundCusp = null;
    state.drawPreviewHit = null;
    state.pickHoverHit = null;
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.decorationHoverHit = null;
    syncMainCanvasCursor();
    state.displayPickInputLocked = false;
    state.displayPickReturnMode = 'draw';
    clearDecorationClickTimer();
    state.vertexDecorations = {};
    state.halfEdgeDecorations = {};
    state.standardDualGraphInput = null;
    state.tiles = Array(rows * cols).fill(null);
    syncAllInputs(rows, cols, state.lattice, state.boundaryMode);
    renderTilePalette();
    resetView(false);
    resizeCanvas();
    updateReport(false);
  }

  function reshapeBoard(rows, cols, latticeName, boundaryInput) {
    const nextLattice = LATTICES[latticeName] ? latticeName : state.lattice;
    const nextBoundaryMode = normalizeBoundaryMode(boundaryInput);
    const nextWrapped = nextBoundaryMode === 'wrapped';
    const sameShape = rows === state.rows
      && cols === state.cols
      && nextLattice === state.lattice
      && nextBoundaryMode === state.boundaryMode;
    if (sameShape) {
      syncAllInputs(rows, cols, state.lattice, state.boundaryMode);
      return;
    }

    clearEditorDrag();
    cancelDrawGesture(false);
    clearDecorationClickTimer();
    const oldRows = state.rows;
    const oldCols = state.cols;
    const oldLattice = state.lattice;
    const oldTiles = state.tiles.slice();
    const oldDecorations = { ...state.vertexDecorations };
    const oldHalfEdgeDecorations = { ...state.halfEdgeDecorations };
    const oldRemovedTiles = cloneRemovedTileSet();
    const oldCutEdges = cloneCutEdgeSet();
    const oldGluedEdges = cloneGluedEdges();
    const oldInputHoles = cloneInputHoleSet();
    const oldBoundaryMode = state.boundaryMode;

    state.rows = rows;
    state.cols = cols;
    state.lattice = nextLattice;
    state.boundaryMode = nextBoundaryMode;
    state.wrapped = nextWrapped;
    syncInputModeForBoundaryChange(oldBoundaryMode, nextBoundaryMode);
    state.hoverIndex = -1;
    state.drawPreviewHit = null;
    state.pickHoverHit = null;
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.decorationHoverHit = null;
    state.backgroundHoverEdge = null;
    state.backgroundHoverCusp = null;
    clearBackgroundBilliard(false);
    state.selectedBackgroundCusp = null;
    clearPendingGlueEdge();
    state.backgroundGlueWarning = '';
    state.backgroundOrientability = null;
    syncMainCanvasCursor();
    state.displayPickInputLocked = false;
    state.displayPickReturnMode = 'draw';
    if (oldLattice !== nextLattice) {
      state.selectedTile = null;
      state.selectedPaletteId = '';
    }
    state.tiles = oldLattice !== nextLattice
      ? Array(rows * cols).fill(null)
      : reshapeTiles(oldTiles, oldRows, oldCols, rows, cols, getLattice().sides);
    state.vertexDecorations = oldLattice !== nextLattice
      ? {}
      : reshapeVertexDecorations(oldDecorations, oldRows, oldCols, rows, cols);
    state.halfEdgeDecorations = oldLattice !== nextLattice ? {} : oldHalfEdgeDecorations;
    state.removedTiles = reshapeRemovedTiles(oldRemovedTiles, oldRows, oldCols, rows, cols);
    state.cutEdges = oldLattice !== nextLattice
      ? new Set()
      : reshapeCutEdges(oldCutEdges, oldRows, oldCols, rows, cols);
    state.gluedEdges = oldLattice !== nextLattice
      ? []
      : reshapeGluedEdges(oldGluedEdges, oldRows, oldCols, rows, cols);
    clearGluedBoundaryHover();
    state.inputHoles = reshapeRemovedTiles(oldInputHoles, oldRows, oldCols, rows, cols);
    clearPendingGlueEdge();
    pruneCutEdges();
    pruneGluedEdges();
    pruneInputHoles();
    state.standardDualGraphInput = null;
    syncAllInputs(rows, cols, state.lattice, state.boundaryMode);
    renderTilePalette();
    resetView(false);
    resizeCanvas();
    updateReport(false);
  }

  function reshapeTiles(oldTiles, oldRows, oldCols, rows, cols, sides) {
    const next = Array(rows * cols).fill(null);
    const rowLimit = Math.min(oldRows, rows);
    const colLimit = Math.min(oldCols, cols);
    for (let row = 0; row < rowLimit; row += 1) {
      for (let col = 0; col < colLimit; col += 1) {
        const oldIndex = indexOf(row, col, oldCols);
        const nextIndex = indexOf(row, col, cols);
        next[nextIndex] = adaptTileToSides(oldTiles[oldIndex], sides);
      }
    }
    return next;
  }

  function reshapeRemovedTiles(oldRemovedTiles, oldRows, oldCols, rows, cols) {
    const next = new Set();
    const rowLimit = Math.min(oldRows, rows);
    const colLimit = Math.min(oldCols, cols);
    for (let row = 0; row < rowLimit; row += 1) {
      for (let col = 0; col < colLimit; col += 1) {
        const oldIndex = indexOf(row, col, oldCols);
        if (oldRemovedTiles.has(oldIndex)) next.add(indexOf(row, col, cols));
      }
    }
    return next;
  }

  function reshapeCutEdges(oldCutEdges, oldRows, oldCols, rows, cols) {
    const next = new Set();
    oldCutEdges.forEach((key) => {
      const parsed = parseCutEdgeKey(key);
      if (!parsed) return;
      const leftRow = Math.floor(parsed.left / oldCols);
      const leftCol = parsed.left % oldCols;
      const rightRow = Math.floor(parsed.right / oldCols);
      const rightCol = parsed.right % oldCols;
      if (leftRow >= rows || leftCol >= cols || rightRow >= rows || rightCol >= cols) return;
      next.add(cutEdgeKey(indexOf(leftRow, leftCol, cols), indexOf(rightRow, rightCol, cols)));
    });
    return next;
  }

  function reshapeGluedEdges(oldGluedEdges, oldRows, oldCols, rows, cols) {
    if (!Array.isArray(oldGluedEdges) || !oldGluedEdges.length) return [];
    return oldGluedEdges
      .map((pair) => {
        const orientation = normalizeGluePairOrientation(pair);
        return {
          first: reshapeBoundaryEdge(pair.first, oldRows, oldCols, rows, cols),
          second: reshapeBoundaryEdge(pair.second, oldRows, oldCols, rows, cols),
          group: normalizeGlueGroup(pair.group),
          reversed: orientation.reversed,
          firstArrowReversed: orientation.firstArrowReversed,
          secondArrowReversed: orientation.secondArrowReversed
        };
      })
      .filter((pair) => pair.first && pair.second);
  }

  function reshapeBoundaryEdge(edge, oldRows, oldCols, rows, cols) {
    if (!edge) return null;
    const oldIndex = Number(edge.index);
    const dir = Number(edge.dir);
    if (!Number.isInteger(oldIndex) || !Number.isInteger(dir)) return null;
    const row = Math.floor(oldIndex / oldCols);
    const col = oldIndex % oldCols;
    if (row < 0 || row >= rows || col < 0 || col >= cols) return null;
    return {
      index: indexOf(row, col, cols),
      dir
    };
  }

  function reshapeVertexDecorations(oldDecorations, oldRows, oldCols, rows, cols) {
    const next = {};
    const rowLimit = Math.min(oldRows, rows);
    const colLimit = Math.min(oldCols, cols);
    for (let row = 0; row < rowLimit; row += 1) {
      for (let col = 0; col < colLimit; col += 1) {
        const oldIndex = indexOf(row, col, oldCols);
        const value = normalizeVertexDecoration(oldDecorations[oldIndex]);
        if (value > 0) next[indexOf(row, col, cols)] = value;
      }
    }
    return next;
  }

  function adaptTileToSides(tile, sides) {
    if (tile == null) return null;
    if (isVertexTileValue(tile)) {
      return vertexTileFromDirs(normalizeVertexTile(tile).filter((dir) => dir >= 0 && dir < sides));
    }
    if (!Array.isArray(tile)) return null;
    return tile
      .map((pair) => {
        if (!Array.isArray(pair) || pair.length < 2) return null;
        const first = Number(pair[0]);
        const second = Number(pair[1]);
        if (!Number.isInteger(first) || !Number.isInteger(second)) return null;
        if (first < 0 || first >= sides || second < 0 || second >= sides || first === second) return null;
        return [first, second];
      })
      .filter(Boolean);
  }

  function generateFromImport() {
    const text = refs.importInput.value.trim();
    if (!text) {
      refs.statusLine.textContent = 'no mosaic data';
      refs.statusLine.classList.add('mosaic-status-bad');
      return;
    }

    const standardGraph = standardDualGraphInputFromText(text);
    if (standardGraph.isValid) {
      applyImportedStandardDualGraph(standardGraph.graph);
      refs.statusLine.textContent = 'graph generated';
      refs.statusLine.classList.remove('mosaic-status-bad');
      return;
    }

    let payload;
    try {
      payload = JSON.parse(text);
    } catch (error) {
      refs.statusLine.textContent = error.message || 'Invalid Mosaic data.';
      refs.statusLine.classList.add('mosaic-status-bad');
      return;
    }

    try {
      const graphPayload = standardDualGraphInputFromPayload(payload);
      if (graphPayload.isValid) {
        applyImportedStandardDualGraph(graphPayload.graph);
        refs.statusLine.textContent = 'graph generated';
        refs.statusLine.classList.remove('mosaic-status-bad');
        return;
      }
      applyImportedMosaic(normalizeExportImportPayload(payload));
      refs.statusLine.textContent = 'mosaic generated';
      refs.statusLine.classList.remove('mosaic-status-bad');
    } catch (error) {
      refs.statusLine.textContent = error.message || 'could not generate mosaic';
      refs.statusLine.classList.add('mosaic-status-bad');
    }
  }

  async function loadSelectedImportPreset() {
    if (!refs.importInput || !refs.importPresetSelect) return;
    const catalog = normalizeImportCatalog(refs.importCatalog && refs.importCatalog.value);
    const id = refs.importPresetSelect.value;
    if (catalog === 'stable-curve') {
      if (id === 'random-stable-curve') {
        try {
          const preset = applyRandomStableCurvePreset();
          refs.statusLine.textContent = `random stable curve loaded (g=${preset.genus}, n=${preset.markings})`;
          refs.statusLine.classList.remove('mosaic-status-bad');
        } catch (error) {
          refs.statusLine.textContent = error.message || 'could not load preset';
          refs.statusLine.classList.add('mosaic-status-bad');
        }
        return;
      }
      const genus = clampInt(refs.dualGraphPresetGenus ? refs.dualGraphPresetGenus.value : 2, 0, MAX_DUAL_GRAPH_PRESET_GENUS, 2);
      const markings = clampInt(refs.dualGraphPresetMarkings ? refs.dualGraphPresetMarkings.value : 5, 0, 6, 5);
      try {
        applyModuliSpaceDualGraphPreset(genus, markings);
        refs.statusLine.textContent = `M_${genus},${markings} preset loaded`;
        refs.statusLine.classList.remove('mosaic-status-bad');
      } catch (error) {
        refs.statusLine.textContent = error.message || 'could not load preset';
        refs.statusLine.classList.add('mosaic-status-bad');
      }
      return;
    }

    const preset = KNOT_PRESETS.find((entry) => entry.id === id) || KNOT_PRESETS[0];
    if (!preset) return;
    const payload = clearDecorationsForKnotLinkImport({
      ...knotPresetPayloadForCurrentLattice(preset),
      inputMode: 'import'
    });
    refs.importInput.value = JSON.stringify(payload, null, 2);
    try {
      applyImportedMosaic(payload);
      refs.statusLine.textContent = `${preset.label} preset loaded (${payload.lattice})`;
      refs.statusLine.classList.remove('mosaic-status-bad');
    } catch (error) {
      refs.statusLine.textContent = error.message || 'could not load preset';
      refs.statusLine.classList.add('mosaic-status-bad');
    }
  }

  function buildCompactBackgroundExport() {
    const compact = {};
    compact.lattice = state.lattice;
    compact.size = `${state.rows}x${state.cols}`;
    compact.surface = currentBackgroundSurface();
    if (state.backgroundMetric !== 'flat') compact.metric = state.backgroundMetric;
    const removed = compactTileListForExport(removedTilesForExport(), state.rows, state.cols, { rect: true });
    const holes = compactTileListForExport(inputHolesForExport(), state.rows, state.cols, { top: true });
    const cuts = compactCutListForExport(cutEdgesForExport());
    const glue = compactGlueListForExport(gluedEdgesForExport(), state.lattice);
    if (removed) compact.removed = removed;
    if (cuts) compact.cuts = cuts;
    if (glue) compact.glue = glue;
    if (holes) compact.holes = holes;
    return compact;
  }

  function knotPresetPayloadForCurrentLattice(preset) {
    if (!preset) return {};
    if (state.lattice === 'square' && preset.squarePayload) return preset.squarePayload;
    return preset.payload || preset.squarePayload || {};
  }

  function syncImportPresetControls() {
    if (!refs.importPresetSelect) return;
    const previous = refs.importPresetSelect.value;
    refs.importPresetSelect.textContent = '';
    const catalog = normalizeImportCatalog(refs.importCatalog && refs.importCatalog.value);
    if (refs.importCatalog) refs.importCatalog.value = catalog;
    if (catalog === 'stable-curve') {
      DUAL_GRAPH_PRESETS.forEach((preset) => {
        const option = document.createElement('option');
        option.value = preset.id;
        option.textContent = preset.label;
        refs.importPresetSelect.appendChild(option);
      });
      refs.importPresetSelect.value = DUAL_GRAPH_PRESETS.some((preset) => preset.id === previous)
        ? previous
        : 'random-stable-curve';
    } else {
      KNOT_PRESETS.forEach((preset) => {
        const option = document.createElement('option');
        option.value = preset.id;
        option.textContent = preset.label;
        refs.importPresetSelect.appendChild(option);
      });
      if (KNOT_PRESETS.some((preset) => preset.id === previous)) refs.importPresetSelect.value = previous;
    }
    if (refs.dualGraphPresetControls) {
      refs.dualGraphPresetControls.hidden = catalog !== 'stable-curve' || refs.importPresetSelect.value !== 'moduli';
    }
  }

  function normalizeImportCatalog(value) {
    return value === 'stable-curve' ? value : 'knot-link';
  }

  function clearDecorationsForKnotLinkImport(payload) {
    return {
      ...payload,
      removedTiles: [],
      cutEdges: [],
      gluedEdges: [],
      inputHoles: [],
      vertexDecorations: {},
      halfEdgeDecorations: {}
    };
  }

  function formatModuliSpaceDualGraphPreset(genus, markings) {
    const n = clampInt(markings, 0, 6, 5);
    const legs = Array.from({ length: n }, (_, index) => index + 1);
    return `Graph : [${clampInt(genus, 0, MAX_DUAL_GRAPH_PRESET_GENUS, 2)}] [[${legs.join(', ')}]] []`;
  }

  function applyModuliSpaceDualGraphPreset(genus, markings) {
    const g = clampInt(genus, 0, MAX_DUAL_GRAPH_PRESET_GENUS, 2);
    const n = clampInt(markings, 0, 6, 5);
    const rows = 5;
    const cols = 5;
    const latticeName = n > 4 ? 'hexagonal' : (LATTICES[state.lattice] ? state.lattice : 'hexagonal');
    const centerIndex = indexOf(2, 2, cols);
    const tiles = Array(rows * cols).fill(null);
    tiles[centerIndex] = plainVertexTileFromDirs(moduliSpaceLegDirs(n, latticeName));
    applyDualGraphTilesPreset({
      rows,
      cols,
      latticeName,
      tiles,
      vertexDecorations: g > 0 ? { [centerIndex]: g } : {},
      importText: formatModuliSpaceDualGraphPreset(g, n)
    });
  }

  function applyRandomStableCurvePreset() {
    const latticeName = LATTICES[state.lattice] ? state.lattice : 'hexagonal';
    const rendered = randomStableCurvePresetData(latticeName);
    applyDualGraphTilesPreset({
      rows: 5,
      cols: 5,
      latticeName,
      tiles: rendered.tiles,
      vertexDecorations: rendered.vertexDecorations
    });
    const graphData = state.dualGraphData && state.dualGraphData.isValid ? state.dualGraphData : null;
    if (graphData && refs.importInput) refs.importInput.value = graphData.standardText;
    const inv = graphData ? dualGraphInvariants(graphData) : null;
    return {
      genus: inv ? inv.genus : rendered.genus,
      markings: inv ? inv.halfEdges : rendered.markings
    };
  }

  function applyDualGraphTilesPreset(options) {
    const rows = clampInt(options && options.rows, MIN_BOARD, MAX_BOARD, 5);
    const cols = clampInt(options && options.cols, MIN_BOARD, MAX_BOARD, 5);
    const latticeName = options && LATTICES[options.latticeName] ? options.latticeName : 'hexagonal';
    const oldRows = state.rows;
    const oldCols = state.cols;
    const oldLattice = state.lattice;
    const oldRemovedTiles = cloneRemovedTileSet();
    const oldCutEdges = cloneCutEdgeSet();
    const oldGluedEdges = cloneGluedEdges();
    const boundaryMode = resolveImportedBoundaryMode(options, state.boundaryMode);
    clearEditorDrag();
    cancelDrawGesture(false);
    clearDecorationClickTimer();
    state.rows = rows;
    state.cols = cols;
    state.lattice = latticeName;
    state.diagramType = 'dual';
    state.boundaryMode = boundaryMode;
    state.wrapped = boundaryMode === 'wrapped';
    state.removedTiles = hasImportedRemovedTiles(options)
      ? importRemovedTiles(options, rows, cols)
      : reshapeRemovedTiles(oldRemovedTiles, oldRows, oldCols, rows, cols);
    state.cutEdges = hasImportedCutEdges(options)
      ? importCutEdges(options, rows, cols)
      : (oldLattice === latticeName ? reshapeCutEdges(oldCutEdges, oldRows, oldCols, rows, cols) : new Set());
    state.gluedEdges = hasImportedGluedEdges(options)
      ? importGluedEdges(options, rows, cols)
      : (oldLattice === latticeName ? reshapeGluedEdges(oldGluedEdges, oldRows, oldCols, rows, cols) : []);
    clearGluedBoundaryHover();
    state.inputHoles = new Set();
    state.wrappedViewMode = 'periodic';
    state.inputMode = 'import';
    state.backgroundMultiEdges = true;
    state.backgroundChainLength = 1;
    state.backgroundChainReversed = false;
    state.backgroundGlueWarning = '';
    state.backgroundOrientability = null;
    state.editMode = 'rotate';
    state.drawAction = 'edge';
    state.knotCodeKind = 'pd';
    state.showErrors = true;
    state.showCoords = false;
    state.showGlueFlaps = false;
    state.glueFlapTargetOnHover = true;
    state.colorComponents = true;
    state.displayPick = false;
    state.showCusps = false;
    state.displayPickInputLocked = false;
    state.displayPickReturnMode = 'draw';
    state.componentColors = [];
    state.edits = 0;
    state.hoverIndex = -1;
    state.drawPreviewHit = null;
    state.pickHoverHit = null;
    state.decorationHoverHit = null;
    state.backgroundHoverEdge = null;
    clearPendingGlueEdge();
    clearBackgroundBilliard(false);
    syncMainCanvasCursor();
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.selectedTile = null;
    state.selectedPaletteId = '';
    state.standardDualGraphInput = null;
    state.tiles = Array(rows * cols).fill(null);
    (Array.isArray(options && options.tiles) ? options.tiles : []).forEach((tile, index) => {
      if (index >= 0 && index < state.tiles.length) state.tiles[index] = tile == null ? null : cloneTile(tile);
    });
    state.vertexDecorations = { ...(options && options.vertexDecorations ? options.vertexDecorations : {}) };
    state.halfEdgeDecorations = {};
    clearRemovedTileContents();
    pruneCutEdges();
    pruneGluedEdges();
    state.dualGraphLayout = null;
    state.dualGraphStructureKey = '';
    clearDualGraphDegenerationChart();

    syncAllInputs(rows, cols, state.lattice, state.boundaryMode);
    syncImportPresetControls();
    if (refs.showErrors) refs.showErrors.checked = state.showErrors;
    if (refs.showCoords) refs.showCoords.checked = state.showCoords;
    if (refs.showGlueFlaps) refs.showGlueFlaps.checked = state.showGlueFlaps;
    if (refs.glueFlapTargetOnHover) refs.glueFlapTargetOnHover.checked = state.glueFlapTargetOnHover !== false;
    if (refs.colorComponents) refs.colorComponents.checked = state.colorComponents;
    if (refs.displayPick) refs.displayPick.checked = state.displayPick;
    if (refs.showCusps) refs.showCusps.checked = state.showCusps;
    if (refs.backgroundMultiEdges) refs.backgroundMultiEdges.checked = !!state.backgroundMultiEdges;
    if (refs.importInput && typeof (options && options.importText) === 'string') refs.importInput.value = options.importText;
    renderTilePalette();
    resetView(false);
    resizeCanvas();
    updateReport(false);
  }

  function moduliSpaceLegDirs(markings, latticeName) {
    const n = clampInt(markings, 0, latticeName === 'hexagonal' ? 6 : 4, 0);
    if (latticeName === 'hexagonal') return [0, 1, 2, 3, 4, 5].slice(0, n);
    const squareDirs = [
      [],
      [0],
      [0, 2],
      [0, 1, 3],
      [0, 1, 2, 3]
    ];
    return squareDirs[n].slice();
  }

  function randomStableCurvePresetData(latticeName) {
    for (let attempt = 0; attempt < 160; attempt += 1) {
      const builder = makeRandomStableCurveBuilder(latticeName);
      if (!builder) continue;
      if (!connectRandomStableCurveVertices(builder)) continue;
      addRandomStableCurveLoops(builder);
      addRandomStableCurveExtraEdges(builder);
      const completed = completeRandomStableCurveBuilder(builder);
      if (completed) return completed;
    }
    return fallbackRandomStableCurvePreset(latticeName);
  }

  function makeRandomStableCurveBuilder(latticeName) {
    const rows = 5;
    const cols = 5;
    const lattice = LATTICES[latticeName] || LATTICES.hexagonal;
    const tiles = Array(rows * cols).fill(null);
    const vertexCount = randomInteger(1, 4);
    const positions = randomStableCurvePositions(vertexCount, rows, cols);
    if (positions.length !== vertexCount) return null;
    return {
      rows,
      cols,
      latticeName,
      lattice,
      tiles,
      vertexPositions: positions,
      vertexByIndex: new Map(positions.map((position, index) => [position, index])),
      spokes: Array.from({ length: vertexCount }, () => new Set()),
      edgeCount: 0
    };
  }

  function connectRandomStableCurveVertices(builder) {
    const order = shuffleArray(Array.from({ length: builder.vertexPositions.length }, (_, index) => index));
    for (let index = 1; index < order.length; index += 1) {
      const from = order[index];
      const to = order[randomInteger(0, index - 1)];
      if (!tryAddRandomStableCurveEdge(builder, from, to)) return false;
    }
    return true;
  }

  function addRandomStableCurveExtraEdges(builder) {
    const vertexCount = builder.vertexPositions.length;
    if (vertexCount < 2) return;
    const extraEdges = weightedRandomChoice([
      [0, 0.48],
      [1, 0.32],
      [2, 0.16],
      [3, 0.04]
    ]);
    for (let count = 0; count < extraEdges; count += 1) {
      if (randomStableCurveCycleRank(builder) >= 4) return;
      for (let attempt = 0; attempt < 12; attempt += 1) {
        const from = randomInteger(0, vertexCount - 1);
        let to = randomInteger(0, vertexCount - 2);
        if (to >= from) to += 1;
        if (tryAddRandomStableCurveEdge(builder, from, to)) break;
      }
    }
  }

  function addRandomStableCurveLoops(builder) {
    const loops = weightedRandomChoice([
      [0, 0.38],
      [1, 0.44],
      [2, 0.18]
    ]);
    for (let count = 0; count < loops; count += 1) {
      if (randomStableCurveCycleRank(builder) >= 4) return;
      const vertices = shuffleArray(Array.from({ length: builder.vertexPositions.length }, (_, index) => index));
      for (const vertex of vertices) {
        if (tryAddRandomStableCurveLoop(builder, vertex)) break;
      }
    }
  }

  function completeRandomStableCurveBuilder(builder) {
    const cycleRank = randomStableCurveCycleRank(builder);
    if (cycleRank > 4) return null;
    for (let genusAttempt = 0; genusAttempt < 40; genusAttempt += 1) {
      const targetGenus = randomInteger(cycleRank, 4);
      const genera = randomWeakComposition(targetGenus - cycleRank, builder.vertexPositions.length);
      const mandatoryLegs = genera.map((genus, vertex) => (
        Math.max(0, minimumStableValence(genus) - builder.spokes[vertex].size)
      ));
      const capacities = builder.spokes.map((spokes, vertex) => (
        safeRandomStableCurveLegDirs(builder, vertex, spokes).length
      ));
      if (mandatoryLegs.some((count, index) => count > capacities[index])) continue;

      const nextSpokes = builder.spokes.map((spokes) => new Set(spokes));
      mandatoryLegs.forEach((count, vertex) => {
        addRandomStableCurveLegs(builder, nextSpokes[vertex], vertex, count);
      });
      let extraLegs = randomInteger(0, 2);
      if (Math.random() < 0.2) extraLegs += randomInteger(1, 3);
      distributeRandomLegs(extraLegs, nextSpokes.map((spokes, vertex) => (
        safeRandomStableCurveLegDirs(builder, vertex, spokes).length
      ))).forEach((count, vertex) => {
        addRandomStableCurveLegs(builder, nextSpokes[vertex], vertex, count);
      });

      const tiles = builder.tiles.map((tile) => clonePlainTile(tile));
      const vertexDecorations = {};
      builder.vertexPositions.forEach((position, vertex) => {
        tiles[position] = plainVertexTileFromDirs(Array.from(nextSpokes[vertex]));
        if (genera[vertex] > 0) vertexDecorations[position] = genera[vertex];
      });
      const markings = nextSpokes.reduce((total, spokes) => total + spokes.size, 0) - (2 * builder.edgeCount);
      return {
        tiles,
        vertexDecorations,
        genus: targetGenus,
        markings
      };
    }
    return null;
  }

  function fallbackRandomStableCurvePreset(latticeName) {
    const tiles = Array(25).fill(null);
    const centerIndex = indexOf(2, 2, 5);
    tiles[centerIndex] = plainVertexTileFromDirs(moduliSpaceLegDirs(3, latticeName));
    return {
      tiles,
      vertexDecorations: {},
      genus: 0,
      markings: 3
    };
  }

  function randomStableCurvePositions(count, rows, cols) {
    const positions = [];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        positions.push(indexOf(row, col, cols));
      }
    }
    return shuffleArray(positions).slice(0, count);
  }

  function distributeRandomLegs(total, capacities) {
    const counts = capacities.map(() => 0);
    for (let leg = 0; leg < total; leg += 1) {
      const candidates = capacities
        .map((capacity, index) => ({ capacity, index }))
        .filter((entry) => counts[entry.index] < entry.capacity);
      if (!candidates.length) break;
      counts[candidates[randomInteger(0, candidates.length - 1)].index] += 1;
    }
    return counts;
  }

  function safeRandomStableCurveLegDirs(builder, vertex, usedDirs) {
    const preference = builder.latticeName === 'hexagonal'
      ? [5, 1, 4, 2, 0, 3]
      : [3, 1, 0, 2];
    return shuffleArray(preference.filter((dir) => (
      !usedDirs.has(dir) && randomStableCurveLegDirIsSafe(builder, vertex, dir)
    )));
  }

  function randomStableCurveLegDirIsSafe(builder, vertex, dir) {
    const vertexIndex = builder.vertexPositions[vertex];
    const next = randomStableCurveNeighborIndex(builder, vertexIndex, dir);
    if (next == null) return true;
    if (builder.vertexByIndex.has(next)) return false;
    return !randomStableCurveTilePortUsed(builder.tiles[next], builder.lattice.opposite[dir]);
  }

  function addRandomStableCurveLegs(builder, usedDirs, vertex, count) {
    safeRandomStableCurveLegDirs(builder, vertex, usedDirs).slice(0, count).forEach((dir) => usedDirs.add(dir));
  }

  function minimumStableValence(genus) {
    if (genus <= 0) return 3;
    if (genus === 1) return 1;
    return 0;
  }

  function randomWeakComposition(total, count) {
    const parts = Array(count).fill(0);
    for (let remaining = total; remaining > 0; remaining -= 1) {
      parts[randomInteger(0, count - 1)] += 1;
    }
    return parts;
  }

  function tryAddRandomStableCurveEdge(builder, from, to) {
    const path = findRandomStableCurvePath(builder, from, to);
    if (!path) return false;
    placeRandomStableCurvePath(builder, path);
    return true;
  }

  function tryAddRandomStableCurveLoop(builder, vertex) {
    const path = findRandomStableCurveLoop(builder, vertex);
    if (!path) return false;
    placeRandomStableCurvePath(builder, path);
    return true;
  }

  function findRandomStableCurvePath(builder, from, to) {
    const sourceIndex = builder.vertexPositions[from];
    const targetIndex = builder.vertexPositions[to];
    const queue = [{ index: sourceIndex, entryDir: null, cells: [sourceIndex], dirs: [] }];
    const visited = new Set([`${sourceIndex}:start`]);
    while (queue.length) {
      const current = queue.shift();
      for (const dir of shuffleArray(Array.from({ length: builder.lattice.sides }, (_, index) => index))) {
        if (!canLeaveRandomStableCurveCell(builder, current, dir, from)) continue;
        const next = randomStableCurveNeighborIndex(builder, current.index, dir);
        if (next == null) continue;
        const nextEntry = builder.lattice.opposite[dir];
        const nextVertex = builder.vertexByIndex.get(next);
        if (nextVertex != null) {
          if (nextVertex !== to || builder.spokes[to].has(nextEntry)) continue;
          return {
            from,
            to,
            cells: current.cells.concat(next),
            dirs: current.dirs.concat(dir)
          };
        }
        if (!canEnterRandomStableCurveCell(builder, next, nextEntry)) continue;
        const key = `${next}:${nextEntry}`;
        if (visited.has(key)) continue;
        visited.add(key);
        queue.push({
          index: next,
          entryDir: nextEntry,
          cells: current.cells.concat(next),
          dirs: current.dirs.concat(dir)
        });
      }
    }
    return null;
  }

  function findRandomStableCurveLoop(builder, vertex) {
    const sourceIndex = builder.vertexPositions[vertex];
    const startDirs = shuffleArray(Array.from({ length: builder.lattice.sides }, (_, index) => index))
      .filter((dir) => !builder.spokes[vertex].has(dir));
    for (const startDir of startDirs) {
      const startIndex = randomStableCurveNeighborIndex(builder, sourceIndex, startDir);
      if (startIndex == null || builder.vertexByIndex.has(startIndex)) continue;
      const entryDir = builder.lattice.opposite[startDir];
      if (!canEnterRandomStableCurveCell(builder, startIndex, entryDir)) continue;
      const queue = [{
        index: startIndex,
        entryDir,
        cells: [sourceIndex, startIndex],
        dirs: [startDir]
      }];
      const visited = new Set([`${startIndex}:${entryDir}`]);
      while (queue.length) {
        const current = queue.shift();
        for (const dir of shuffleArray(Array.from({ length: builder.lattice.sides }, (_, index) => index))) {
          if (!canLeaveRandomStableCurveCell(builder, current, dir, vertex)) continue;
          const next = randomStableCurveNeighborIndex(builder, current.index, dir);
          if (next == null) continue;
          const nextEntry = builder.lattice.opposite[dir];
          const nextVertex = builder.vertexByIndex.get(next);
          if (nextVertex != null) {
            if (nextVertex !== vertex) continue;
            if (nextEntry === startDir || builder.spokes[vertex].has(nextEntry)) continue;
            return {
              from: vertex,
              to: vertex,
              cells: current.cells.concat(next),
              dirs: current.dirs.concat(dir)
            };
          }
          if (!canEnterRandomStableCurveCell(builder, next, nextEntry)) continue;
          const key = `${next}:${nextEntry}`;
          if (visited.has(key)) continue;
          visited.add(key);
          queue.push({
            index: next,
            entryDir: nextEntry,
            cells: current.cells.concat(next),
            dirs: current.dirs.concat(dir)
          });
        }
      }
    }
    return null;
  }

  function canLeaveRandomStableCurveCell(builder, current, dir, sourceVertex) {
    const vertex = builder.vertexByIndex.get(current.index);
    if (vertex != null) return vertex === sourceVertex && !builder.spokes[vertex].has(dir);
    return current.entryDir !== dir && canAddRandomStableCurveArc(builder.tiles[current.index], current.entryDir, dir);
  }

  function canEnterRandomStableCurveCell(builder, index, entryDir) {
    return !randomStableCurveTilePortUsed(builder.tiles[index], entryDir);
  }

  function canAddRandomStableCurveArc(tile, first, second) {
    return Number.isInteger(first)
      && Number.isInteger(second)
      && first !== second
      && !randomStableCurveTilePortUsed(tile, first)
      && !randomStableCurveTilePortUsed(tile, second);
  }

  function randomStableCurveTilePortUsed(tile, dir) {
    return Array.isArray(tile) && tile.some((pair) => pair[0] === dir || pair[1] === dir);
  }

  function randomStableCurveNeighborIndex(builder, index, dir) {
    const row = Math.floor(index / builder.cols);
    const col = index % builder.cols;
    const next = neighbor(row, col, dir, builder.rows, builder.cols, builder.lattice, false);
    return next ? indexOf(next.row, next.col, builder.cols) : null;
  }

  function placeRandomStableCurvePath(builder, path) {
    builder.spokes[path.from].add(path.dirs[0]);
    builder.spokes[path.to].add(builder.lattice.opposite[path.dirs[path.dirs.length - 1]]);
    for (let index = 1; index < path.cells.length - 1; index += 1) {
      addRandomStableCurveArc(
        builder.tiles,
        path.cells[index],
        builder.lattice.opposite[path.dirs[index - 1]],
        path.dirs[index]
      );
    }
    builder.edgeCount += 1;
  }

  function addRandomStableCurveArc(tiles, index, first, second) {
    if (!Array.isArray(tiles[index])) tiles[index] = [];
    tiles[index].push([first, second]);
  }

  function randomStableCurveCycleRank(builder) {
    return Math.max(0, builder.edgeCount - builder.vertexPositions.length + 1);
  }

  function clonePlainTile(tile) {
    return Array.isArray(tile) ? tile.map((pair) => pair.slice(0, 2)) : null;
  }

  function weightedRandomChoice(entries) {
    const total = entries.reduce((sum, entry) => sum + entry[1], 0);
    let target = Math.random() * total;
    for (const [value, weight] of entries) {
      target -= weight;
      if (target <= 0) return value;
    }
    return entries[entries.length - 1][0];
  }

  function randomInteger(min, max) {
    const low = Math.ceil(min);
    const high = Math.floor(max);
    if (high <= low) return low;
    return low + Math.floor(Math.random() * ((high - low) + 1));
  }

  function plainVertexTileFromDirs(dirs) {
    return {
      type: 'vertex',
      edges: Array.isArray(dirs) ? dirs.slice() : []
    };
  }

  function applyImportedStandardDualGraph(graph) {
    const normalized = normalizeStandardDualGraphInput(graph);
    if (!normalized.isValid) throw new Error(normalized.reason || 'graph import failed');
    state.diagramType = 'dual';
    state.wrapped = state.boundaryMode === 'wrapped';
    state.inputMode = 'import';
    state.standardDualGraphInput = {
      genera: normalized.genera.slice(),
      legs: normalized.legs.map((entries) => entries.slice()),
      edges: normalized.edges.map((pair) => pair.slice(0, 2)),
      decorations: { ...normalized.decorations }
    };
    state.tiles = Array(state.rows * state.cols).fill(null);
    state.vertexDecorations = {};
    state.halfEdgeDecorations = {};
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
    state.decorationHoverHit = null;
    state.backgroundHoverEdge = null;
    state.dualGraphLayout = null;
    state.dualGraphStructureKey = '';
    clearDualGraphDegenerationChart();
    syncAllInputs(state.rows, state.cols, state.lattice, state.boundaryMode);
    renderTilePalette();
    updateReport(false);
  }

  function standardDualGraphInputFromPayload(payload) {
    if (typeof payload === 'string') return standardDualGraphInputFromText(payload);
    if (!payload || typeof payload !== 'object') return { isValid: false };
    if (typeof payload.graph === 'string') {
      const parsed = standardDualGraphInputFromText(payload.graph);
      if (!parsed.isValid) return parsed;
      return {
        isValid: true,
        graph: {
          ...parsed.graph,
          decorations: payload.decorations || payload.labels || {}
        }
      };
    }
    const normalized = normalizeStandardDualGraphInput(payload.graph ? payload : { graph: payload });
    return normalized.isValid
      ? { isValid: true, graph: payload.graph ? payload : { graph: payload } }
      : { isValid: false, reason: normalized.reason };
  }

  function standardDualGraphInputFromText(text) {
    const source = String(text || '').trim();
    if (!/^Graph\s*:/i.test(source)) return { isValid: false };
    const body = source.replace(/^Graph\s*:\s*/i, '');
    const first = readBracketGroup(body, 0);
    if (!first) return { isValid: false, reason: 'could not read genus list' };
    const second = readBracketGroup(body, first.end);
    if (!second) return { isValid: false, reason: 'could not read leg list' };
    const third = readBracketGroup(body, second.end);
    if (!third) return { isValid: false, reason: 'could not read edge list' };
    try {
      return {
        isValid: true,
        graph: {
          genera: JSON.parse(first.text),
          legs: JSON.parse(second.text),
          edges: parseStandardDualGraphEdgePairs(third.text)
        }
      };
    } catch (error) {
      return { isValid: false, reason: error.message || 'could not parse graph' };
    }
  }

  function readBracketGroup(text, startIndex) {
    const start = String(text).indexOf('[', startIndex);
    if (start < 0) return null;
    let depth = 0;
    for (let index = start; index < text.length; index += 1) {
      const char = text[index];
      if (char === '[') depth += 1;
      if (char === ']') {
        depth -= 1;
        if (depth === 0) {
          return {
            text: text.slice(start, index + 1),
            end: index + 1
          };
        }
      }
    }
    return null;
  }

  function parseStandardDualGraphEdgePairs(text) {
    const trimmed = String(text || '').trim();
    if (trimmed === '[]') return [];
    const pairs = [];
    const pattern = /\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/g;
    let match;
    while ((match = pattern.exec(trimmed))) {
      pairs.push([Number(match[1]), Number(match[2])]);
    }
    if (!pairs.length) return JSON.parse(trimmed);
    return pairs;
  }

  function importedWrappedViewMode(payload, previousValue = 'periodic') {
    if (!payload || !Object.prototype.hasOwnProperty.call(payload, 'wrappedViewMode')) {
      return previousValue === 'single' ? 'single' : 'periodic';
    }
    return payload.wrappedViewMode === 'single' ? 'single' : 'periodic';
  }

  function importedDisplaySettings(display, previous = {}) {
    const source = display && typeof display === 'object' ? display : {};
    const has = (key) => Object.prototype.hasOwnProperty.call(source, key);
    return {
      showErrors: has('showOpenEnds') ? source.showOpenEnds !== false : previous.showErrors,
      showCoords: has('showCoords') ? !!source.showCoords : previous.showCoords,
      showGlueFlaps: has('glueFlaps') ? !!source.glueFlaps : previous.showGlueFlaps,
      glueFlapTargetOnHover: has('glueFlapTargetOnHover')
        ? source.glueFlapTargetOnHover !== false
        : previous.glueFlapTargetOnHover,
      colorComponents: has('colorComponents') ? source.colorComponents !== false : previous.colorComponents,
      displayPick: has('pick') ? !!source.pick : previous.displayPick,
      showCusps: has('cusps') ? !!source.cusps : previous.showCusps,
      showSeifertSurface: has('showSeifertSurface')
        ? !!source.showSeifertSurface
        : previous.showSeifertSurface,
      showSeifertBackground: has('showSeifertBackground')
        ? !!source.showSeifertBackground
        : previous.showSeifertBackground,
      colorSeifertBoundaries: has('colorSeifertBoundaries')
        ? !!source.colorSeifertBoundaries
        : previous.colorSeifertBoundaries,
      seifertBandWidth: normalizeSeifertBandWidth(
        has('seifertBandWidth') ? source.seifertBandWidth : previous.seifertBandWidth
      ),
      seifertSurfaceColor: normalizeSeifertSurfaceColor(
        has('seifertSurfaceColor') ? source.seifertSurfaceColor : previous.seifertSurfaceColor,
        previous.seifertSurfaceColor
      )
    };
  }

  function applyImportedMosaic(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('mosaic data must be an object');
    const previousDisplay = {
      wrappedViewMode: state.wrappedViewMode,
      showErrors: state.showErrors,
      showCoords: state.showCoords,
      showGlueFlaps: state.showGlueFlaps,
      glueFlapTargetOnHover: state.glueFlapTargetOnHover,
      colorComponents: state.colorComponents,
      displayPick: state.displayPick,
      showCusps: state.showCusps,
      showSeifertSurface: state.showSeifertSurface,
      showSeifertBackground: state.showSeifertBackground,
      colorSeifertBoundaries: state.colorSeifertBoundaries,
      seifertBandWidth: state.seifertBandWidth,
      seifertSurfaceColor: state.seifertSurfaceColor
    };
    state.standardDualGraphInput = null;
    const oldRows = state.rows;
    const oldCols = state.cols;
    const oldLattice = state.lattice;
    const oldRemovedTiles = cloneRemovedTileSet();
    const oldCutEdges = cloneCutEdgeSet();
    const oldGluedEdges = cloneGluedEdges();
    const rows = clampInt(payload.rows, MIN_BOARD, MAX_BOARD, state.rows);
    const cols = clampInt(payload.cols, MIN_BOARD, MAX_BOARD, state.cols);
    const latticeName = LATTICES[payload.lattice] ? payload.lattice : state.lattice;
    const diagramType = normalizeDiagramType(payload.diagramType || payload.type);
    const boundaryMode = resolveImportedBoundaryMode(payload, state.boundaryMode);
    const wrapped = boundaryMode === 'wrapped';

    state.rows = rows;
    state.cols = cols;
    state.lattice = latticeName;
    state.diagramType = diagramType;
    state.boundaryMode = boundaryMode;
    state.wrapped = wrapped;
    state.wrappedViewMode = importedWrappedViewMode(payload, previousDisplay.wrappedViewMode);
    state.inputMode = normalizeInputMode(payload.inputMode);
    state.backgroundAction = normalizeBackgroundAction(payload.backgroundAction || (payload.backgroundSpace && payload.backgroundSpace.action));
    state.backgroundMultiEdges = payload.backgroundMultiEdges !== false
      && !(payload.backgroundSpace && payload.backgroundSpace.multiEdges === false);
    state.backgroundChainLength = normalizeBackgroundChainLength(
      payload.backgroundChainLength != null
        ? payload.backgroundChainLength
        : (payload.backgroundSpace && payload.backgroundSpace.chainLength)
    );
    state.backgroundChainReversed = !!(
      payload.backgroundChainReversed
      || (payload.backgroundSpace && payload.backgroundSpace.chainReversed)
    );
    state.backgroundCuspMarkerScale = normalizeBackgroundCuspMarkerScale(
      payload.backgroundCuspMarkerScale != null
        ? payload.backgroundCuspMarkerScale
        : (payload.backgroundSpace && payload.backgroundSpace.cuspMarkerScale)
    );
    state.backgroundBilliardSpeed = normalizeBackgroundBilliardSpeed(
      payload.backgroundBilliardSpeed != null
        ? payload.backgroundBilliardSpeed
        : (payload.backgroundSpace && payload.backgroundSpace.billiardSpeed)
    );
    state.backgroundBilliardTrailLength = normalizeBackgroundBilliardTrailLength(
      payload.backgroundBilliardTrailLength != null
        ? payload.backgroundBilliardTrailLength
        : (payload.backgroundSpace && payload.backgroundSpace.billiardTrailLength)
    );
    state.backgroundBilliardArrowLength = normalizeBackgroundBilliardArrowLength(
      payload.backgroundBilliardArrowLength != null
        ? payload.backgroundBilliardArrowLength
        : (payload.backgroundSpace && payload.backgroundSpace.billiardArrowLength)
    );
    state.backgroundBilliardHitMarkers = normalizeBackgroundBilliardHitMarkers(
      payload.backgroundBilliardHitMarkers
      || (payload.backgroundSpace && payload.backgroundSpace.billiardHitMarkers)
    );
    state.backgroundMetric = normalizeBackgroundMetric(
      payload.backgroundMetric || payload.metric || (payload.backgroundSpace && payload.backgroundSpace.metric)
    );
    cancelHyperbolicMetricWorker();
    state.hyperbolicMetricResult = null;
    state.hyperbolicMetricTopologyKey = '';
    state.hyperbolicMetricStatus = 'idle';
    state.hyperbolicMetricMessage = state.backgroundMetric !== 'flat' ? 'Waiting to uniformize imported topology.' : 'Flat metric selected.';
    state.editMode = normalizeEditMode(payload.clickMode || payload.editMode);
    state.drawAction = normalizeDrawAction(payload.drawAction || (payload.display && payload.display.drawAction));
    if (state.diagramType === 'dual' && (payload.drawAddVertices || (payload.display && payload.display.drawAddVertices))) {
      state.drawAction = 'vertex';
    }
    state.knotCodeKind = normalizeKnotCodeKind(payload.knotCodeKind || (payload.display && payload.display.knotCodeKind));
    Object.assign(state, importedDisplaySettings(payload.display, previousDisplay));
    state.displayPickInputLocked = false;
    state.displayPickReturnMode = 'draw';
    state.componentColors = [];
    state.edits = Number.isFinite(Number(payload.edits)) ? Math.max(0, Math.trunc(Number(payload.edits))) : 0;
    state.backgroundOrientability = null;
    state.halfEdgeLabelStyle = normalizeHalfEdgeLabelStyle(payload.halfEdgeLabelStyle || (payload.display && payload.display.halfEdgeLabelStyle));
    state.clearVertexDecorations = payload.clearVertexDecorations !== false;
    state.clearHalfEdgeDecorations = payload.clearHalfEdgeDecorations !== false;
    state.hoverIndex = -1;
    state.drawPreviewHit = null;
    state.pickHoverHit = null;
    state.decorationHoverHit = null;
    state.backgroundHoverEdge = null;
    clearPendingGlueEdge();
    clearBackgroundBilliard(false);
    syncMainCanvasCursor();
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.selectedTile = null;
    state.selectedPaletteId = payload.selectedPaletteId || '';
    state.tiles = importTiles(payload.tiles, rows, cols);
    state.removedTiles = hasImportedRemovedTiles(payload)
      ? importRemovedTiles(payload, rows, cols)
      : reshapeRemovedTiles(oldRemovedTiles, oldRows, oldCols, rows, cols);
    state.cutEdges = hasImportedCutEdges(payload)
      ? importCutEdges(payload, rows, cols)
      : (oldLattice === latticeName ? reshapeCutEdges(oldCutEdges, oldRows, oldCols, rows, cols) : new Set());
    state.gluedEdges = hasImportedGluedEdges(payload)
      ? importGluedEdges(payload, rows, cols)
      : (oldLattice === latticeName ? reshapeGluedEdges(oldGluedEdges, oldRows, oldCols, rows, cols) : []);
    clearGluedBoundaryHover();
    state.inputHoles = hasImportedInputHoles(payload)
      ? importInputHoles(payload, rows, cols)
      : reshapeRemovedTiles(cloneInputHoleSet(), oldRows, oldCols, rows, cols);
    state.vertexDecorations = importVertexDecorations(payload, rows, cols);
    state.halfEdgeDecorations = importHalfEdgeDecorations(payload);
    clearRemovedTileContents();
    pruneCutEdges();
    pruneGluedEdges();
    pruneInputHoles();

    syncAllInputs(rows, cols, state.lattice, state.boundaryMode);
    refs.showErrors.checked = state.showErrors;
    refs.showCoords.checked = state.showCoords;
    if (refs.showGlueFlaps) refs.showGlueFlaps.checked = state.showGlueFlaps;
    if (refs.glueFlapTargetOnHover) refs.glueFlapTargetOnHover.checked = state.glueFlapTargetOnHover !== false;
    refs.colorComponents.checked = state.colorComponents;
    refs.displayPick.checked = state.displayPick;
    if (refs.showCusps) refs.showCusps.checked = state.showCusps;
    syncSeifertSurfaceControls();
    refs.drawAction.value = state.drawAction;
    refs.knotCodeKind.value = state.knotCodeKind;
    if (refs.backgroundAction) refs.backgroundAction.value = state.backgroundAction;
    if (refs.backgroundMultiEdges) refs.backgroundMultiEdges.checked = !!state.backgroundMultiEdges;
    syncBackgroundBilliardControls();
    if (refs.halfEdgeLabelStyle) refs.halfEdgeLabelStyle.value = state.halfEdgeLabelStyle;
    if (refs.clearVertexDecorations) refs.clearVertexDecorations.checked = !!state.clearVertexDecorations;
    if (refs.clearHalfEdgeDecorations) refs.clearHalfEdgeDecorations.checked = !!state.clearHalfEdgeDecorations;
    renderTilePalette();
    resizeCanvas();
    importBackgroundBilliardState(payload);
    applyImportedView(payload.view);
    if (state.displayPick) beginDisplayPickCapture();
    else updateInputModeLock();
    updateReport(false);
  }

  function importTiles(entries, rows, cols) {
    const tiles = Array(rows * cols).fill(null);
    if (!Array.isArray(entries)) return tiles;

    entries.forEach((entry, entryIndex) => {
      const index = importedTileIndex(entry, entryIndex, rows, cols);
      if (index < 0 || index >= tiles.length) return;
      tiles[index] = importedTileValue(entry);
    });
    return tiles;
  }

  function importRemovedTiles(payload, rows, cols) {
    const removed = new Set();
    if (!payload || typeof payload !== 'object') return removed;
    const sources = [];
    if (Array.isArray(payload.removedTiles)) sources.push(...payload.removedTiles);
    if (Array.isArray(payload.backgroundRemovedTiles)) sources.push(...payload.backgroundRemovedTiles);

    sources.forEach((entry) => {
      let index = -1;
      if (Number.isInteger(Number(entry))) {
        index = Number(entry);
      } else if (entry && typeof entry === 'object') {
        const row = Number(entry.row);
        const col = Number(entry.col);
        if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
          index = indexOf(row - 1, col - 1, cols);
        } else if (Number.isInteger(Number(entry.index))) {
          index = Number(entry.index);
        }
      }
      if (Number.isInteger(index) && index >= 0 && index < rows * cols) removed.add(index);
    });
    return removed;
  }

  function importInputHoles(payload, rows, cols) {
    const holes = new Set();
    for (const source of [payload, payload.backgroundSpace]) {
      const value = source?.inputHoles ?? source?.holes;
      const entries = typeof value === 'string' ? parseCompactTileRefs(value, rows, cols, { top: true }) : value;
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        const index = importedEndpointIndex(entry, rows, cols);
        if (index >= 0) holes.add(index);
      }
    }
    return holes;
  }

  function parseCompactTileRefs(value, rows, cols, options = {}) {
    const text = String(value || '').trim();
    if (!text) return [];
    if (options.top && text.toLowerCase() === 'top') {
      return Array.from({ length: cols }, (_, col) => ({ row: 1, col: col + 1 }));
    }
    const refs = [];
    text.split(/[;\n]+/).map((entry) => entry.trim()).filter(Boolean).forEach((entry) => {
      const rect = entry.match(/^rect\(([^,]+),([^)]+)\)$/i);
      if (rect) {
        expandCompactTileRefs(parseCompactNumberRange(rect[1]), parseCompactNumberRange(rect[2]), rows, cols)
          .forEach((tile) => refs.push(tile));
        return;
      }
      const parts = entry.split(',').map((part) => part.trim());
      if (parts.length !== 2) return;
      expandCompactTileRefs(parseCompactNumberRange(parts[0]), parseCompactNumberRange(parts[1]), rows, cols)
        .forEach((tile) => refs.push(tile));
    });
    return refs;
  }

  function parseCompactNumberRange(value) {
    const text = String(value || '').trim();
    const range = text.match(/^(-?\d+)\s*\.\.\s*(-?\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      const step = start <= end ? 1 : -1;
      const values = [];
      for (let current = start; step > 0 ? current <= end : current >= end; current += step) values.push(current);
      return values;
    }
    return /^-?\d+$/.test(text) ? [Number(text)] : [];
  }

  function expandCompactTileRefs(rowValues, colValues, rows, cols) {
    const refs = [];
    rowValues.forEach((row) => {
      colValues.forEach((col) => {
        if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
          refs.push({ row, col });
        }
      });
    });
    return refs;
  }

  function importCutEdges(payload, rows, cols) {
    const cuts = new Set();
    if (!payload || typeof payload !== 'object') return cuts;
    const entries = [];
    if (Array.isArray(payload.cutEdges)) entries.push(...payload.cutEdges);
    if (Array.isArray(payload.backgroundCutEdges)) entries.push(...payload.backgroundCutEdges);
    if (payload.backgroundSpace && typeof payload.backgroundSpace === 'object') {
      if (Array.isArray(payload.backgroundSpace.cutEdges)) entries.push(...payload.backgroundSpace.cutEdges);
      if (Array.isArray(payload.backgroundSpace.boundaries)) entries.push(...payload.backgroundSpace.boundaries);
    }

    entries.forEach((entry) => {
      const endpoints = importedCutEdgeEndpoints(entry, rows, cols);
      if (!endpoints) return;
      const key = cutEdgeKey(endpoints.left, endpoints.right);
      if (isValidCutEdgeKey(key, rows, cols)) cuts.add(key);
    });
    return cuts;
  }

  function importGluedEdges(payload, rows, cols) {
    const glued = [];
    if (!payload || typeof payload !== 'object') return glued;
    const entries = [];
    if (Array.isArray(payload.gluedEdges)) entries.push(...payload.gluedEdges);
    if (Array.isArray(payload.backgroundGluedEdges)) entries.push(...payload.backgroundGluedEdges);
    if (payload.backgroundSpace && typeof payload.backgroundSpace === 'object') {
      if (Array.isArray(payload.backgroundSpace.gluedEdges)) entries.push(...payload.backgroundSpace.gluedEdges);
      if (Array.isArray(payload.backgroundSpace.gluedBoundaries)) entries.push(...payload.backgroundSpace.gluedBoundaries);
    }

    const seen = new Set();
    entries.forEach((entry) => {
      const pair = importedGluedBoundaryPair(entry, rows, cols);
      if (!pair) return;
      const key = gluedPairKey(pair);
      if (!key || seen.has(key)) return;
      seen.add(key);
      glued.push(pair);
    });
    return glued;
  }

  function importedGluedBoundaryPair(entry, rows, cols) {
    if (Array.isArray(entry) && entry.length >= 2) {
      const first = importedBoundaryEdge(entry[0], rows, cols);
      const second = importedBoundaryEdge(entry[1], rows, cols);
      return first && second
        ? { first, second, group: null, reversed: false, firstArrowReversed: false, secondArrowReversed: true }
        : null;
    }
    if (!entry || typeof entry !== 'object') return null;
    const firstValue = firstPresentValue(entry, ['first', 'left', 'a', 'from']);
    const secondValue = firstPresentValue(entry, ['second', 'right', 'b', 'to']);
    const first = importedBoundaryEdge(firstValue, rows, cols);
    const second = importedBoundaryEdge(secondValue, rows, cols);
    if (!first || !second) return null;
    const orientation = normalizeGluePairOrientation(entry);
    return {
      first,
      second,
      group: normalizeGlueGroup(entry.group),
      reversed: orientation.reversed,
      firstArrowReversed: orientation.firstArrowReversed,
      secondArrowReversed: orientation.secondArrowReversed
    };
  }

  function importedBoundaryEdge(value, rows, cols) {
    if (!value || typeof value !== 'object') return null;
    const index = importedEndpointIndex(value, rows, cols);
    if (index < 0) return null;
    const dirValue = value.dir != null ? value.dir : value.edge;
    if (dirValue == null) return null;
    const dir = strictImportedDir(dirValue);
    if (dir == null) return null;
    const edge = { index, dir };
    return isValidBoundaryEdge(edge, rows, cols) ? edge : null;
  }

  function strictImportedDir(value) {
    const lattice = getLattice();
    if (typeof value === 'string') {
      const normalized = value.trim().toUpperCase();
      const named = lattice.dirNames.findIndex((name) => name.toUpperCase() === normalized);
      if (named >= 0) return named;
      if (!/^-?\d+$/.test(normalized)) return null;
    }
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return null;
    return modulo(Math.trunc(parsed), lattice.sides);
  }

  function importedCutEdgeEndpoints(entry, rows, cols) {
    if (Array.isArray(entry) && entry.length >= 2) {
      const left = importedEndpointIndex(entry[0], rows, cols);
      const right = importedEndpointIndex(entry[1], rows, cols);
      return left >= 0 && right >= 0 ? { left, right } : null;
    }
    if (!entry || typeof entry !== 'object') return null;
    const leftValue = firstPresentValue(entry, ['left', 'a', 'from', 'first']);
    const rightValue = firstPresentValue(entry, ['right', 'b', 'to', 'second']);
    const left = importedEndpointIndex(leftValue, rows, cols);
    const right = importedEndpointIndex(rightValue, rows, cols);
    if (left >= 0 && right >= 0) return { left, right };
    if (Number.isInteger(Number(entry.leftIndex)) && Number.isInteger(Number(entry.rightIndex))) {
      return {
        left: Number(entry.leftIndex),
        right: Number(entry.rightIndex)
      };
    }
    if (Number.isInteger(Number(entry.index)) && entry.dir != null) {
      const index = Number(entry.index);
      const row = Math.floor(index / cols);
      const col = index % cols;
      const next = neighbor(row, col, normalizeDir(entry.dir, getLattice().sides), rows, cols, getLattice(), false);
      return next ? { left: index, right: indexOf(next.row, next.col, cols) } : null;
    }
    return null;
  }

  function firstPresentValue(source, keys) {
    for (const key of keys) {
      if (Object.prototype.hasOwnProperty.call(source, key)) return source[key];
    }
    return undefined;
  }

  function importedEndpointIndex(value, rows, cols) {
    if (Number.isInteger(Number(value))) {
      const index = Number(value);
      return index >= 0 && index < rows * cols ? index : -1;
    }
    if (value && typeof value === 'object') {
      const row = Number(value.row);
      const col = Number(value.col);
      if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
        return indexOf(row - 1, col - 1, cols);
      }
      if (Number.isInteger(Number(value.index))) {
        const index = Number(value.index);
        return index >= 0 && index < rows * cols ? index : -1;
      }
    }
    return -1;
  }

  function hasImportedRemovedTiles(payload) {
    return !!(payload && typeof payload === 'object' && (
      Array.isArray(payload.removedTiles) || Array.isArray(payload.backgroundRemovedTiles)
    ));
  }

  function hasImportedInputHoles(payload) {
    return [payload, payload.backgroundSpace].some(source => source && ('inputHoles' in source || 'holes' in source));
  }

  function hasImportedCutEdges(payload) {
    return !!(payload && typeof payload === 'object' && (
      Array.isArray(payload.cutEdges)
      || Array.isArray(payload.backgroundCutEdges)
      || (payload.backgroundSpace && typeof payload.backgroundSpace === 'object' && (
        Array.isArray(payload.backgroundSpace.cutEdges)
        || Array.isArray(payload.backgroundSpace.boundaries)
      ))
    ));
  }

  function hasImportedGluedEdges(payload) {
    return !!(payload && typeof payload === 'object' && (
      Array.isArray(payload.gluedEdges)
      || Array.isArray(payload.backgroundGluedEdges)
      || (payload.backgroundSpace && typeof payload.backgroundSpace === 'object' && (
        Array.isArray(payload.backgroundSpace.gluedEdges)
        || Array.isArray(payload.backgroundSpace.gluedBoundaries)
      ))
    ));
  }

  function hasImportedCutEdgeEntries(payload) {
    return !!(payload && typeof payload === 'object' && (
      (Array.isArray(payload.cutEdges) && payload.cutEdges.length > 0)
      || (Array.isArray(payload.backgroundCutEdges) && payload.backgroundCutEdges.length > 0)
      || (payload.backgroundSpace && typeof payload.backgroundSpace === 'object' && (
        (Array.isArray(payload.backgroundSpace.cutEdges) && payload.backgroundSpace.cutEdges.length > 0)
        || (Array.isArray(payload.backgroundSpace.boundaries) && payload.backgroundSpace.boundaries.length > 0)
      ))
    ));
  }

  function hasImportedGluedEdgeEntries(payload) {
    return !!(payload && typeof payload === 'object' && (
      (Array.isArray(payload.gluedEdges) && payload.gluedEdges.length > 0)
      || (Array.isArray(payload.backgroundGluedEdges) && payload.backgroundGluedEdges.length > 0)
      || (payload.backgroundSpace && typeof payload.backgroundSpace === 'object' && (
        (Array.isArray(payload.backgroundSpace.gluedEdges) && payload.backgroundSpace.gluedEdges.length > 0)
        || (Array.isArray(payload.backgroundSpace.gluedBoundaries) && payload.backgroundSpace.gluedBoundaries.length > 0)
      ))
    ));
  }

  function hasImportedRemovedTileEntries(payload) {
    return !!(payload && typeof payload === 'object' && (
      (Array.isArray(payload.removedTiles) && payload.removedTiles.length > 0)
      || (Array.isArray(payload.backgroundRemovedTiles) && payload.backgroundRemovedTiles.length > 0)
    ));
  }

  function importedBoundaryModeValue(value) {
    if (value === true || value === 'true' || value === 'wrapped') return 'wrapped';
    if (value === 'glued' || value === 'glue' || value === 'background') return 'glued';
    if (value === 'grid') return 'grid';
    return '';
  }

  function resolveImportedBoundaryMode(payload, fallbackMode) {
    const fallback = normalizeBoundaryMode(fallbackMode);
    if (!payload || typeof payload !== 'object') return fallback;
    const boundary = importedBoundaryModeValue(payload.boundary);
    const boundaryMode = importedBoundaryModeValue(payload.boundaryMode);
    if (boundary === 'grid' || boundary === 'wrapped' || boundary === 'glued') return boundary;
    if (boundaryMode === 'wrapped' || boundaryMode === 'glued') return boundaryMode;
    if (payload.wrapped === true) return 'wrapped';
    if (hasImportedRemovedTileEntries(payload) || hasImportedCutEdgeEntries(payload) || hasImportedGluedEdgeEntries(payload)) return 'glued';
    return fallback;
  }

  function importedTileIndex(entry, entryIndex, rows, cols) {
    if (entry && typeof entry === 'object') {
      const row = Number(entry.row);
      const col = Number(entry.col);
      if (Number.isInteger(row) && Number.isInteger(col) && row >= 1 && row <= rows && col >= 1 && col <= cols) {
        return indexOf(row - 1, col - 1, cols);
      }
    }
    return entryIndex < rows * cols ? entryIndex : -1;
  }

  function importedTileValue(entry) {
    let value = entry;
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      if (Object.prototype.hasOwnProperty.call(entry, 'tile')) value = entry.tile;
      else if (isDualGraph() && (Array.isArray(entry.vertexEdges) || Array.isArray(entry.spokes))) {
        value = vertexTileFromDirs(entry.vertexEdges || entry.spokes);
      } else if (Number.isFinite(Number(entry.mask))) {
        value = isDualGraph() ? vertexTileFromDirs(maskToDirs(Number(entry.mask))) : tileFromMask(Number(entry.mask));
      }
      else value = null;
    }
    if (value == null) return null;
    if (isDualGraph() && !isVertexTileValue(value)) {
      if (Array.isArray(value) && !value.some((entry) => Array.isArray(entry))) return vertexTileFromDirs(value);
      return null;
    }
    if (!isDualGraph() && !Array.isArray(value)) return null;
    return cloneTile(value);
  }

  function importVertexDecorations(payload, rows, cols) {
    const decorations = {};
    const entries = Array.isArray(payload.tiles) ? payload.tiles : [];
    entries.forEach((entry, entryIndex) => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return;
      const index = importedTileIndex(entry, entryIndex, rows, cols);
      if (index < 0 || index >= rows * cols || !isVertexTileValue(state.tiles[index])) return;
      const value = normalizeVertexDecoration(entry.decoration ?? entry.vertexDecoration);
      if (value > 0) decorations[index] = value;
    });

    if (payload.vertexDecorations && typeof payload.vertexDecorations === 'object') {
      Object.entries(payload.vertexDecorations).forEach(([key, value]) => {
        const index = Number(key);
        const decoration = normalizeVertexDecoration(value);
        if (Number.isInteger(index) && index >= 0 && index < rows * cols && decoration > 0 && isVertexTileValue(state.tiles[index])) {
          decorations[index] = decoration;
        }
      });
    }

    return decorations;
  }

  function importHalfEdgeDecorations(payload) {
    const decorations = {};
    const addDecoration = (key, value) => {
      const normalizedKey = String(key || '').trim();
      const normalizedValue = normalizeHalfEdgeDecoration(value);
      if (normalizedKey && normalizedValue) decorations[normalizedKey] = normalizedValue;
    };

    if (payload.halfEdgeDecorations && typeof payload.halfEdgeDecorations === 'object') {
      Object.entries(payload.halfEdgeDecorations).forEach(([key, value]) => addDecoration(key, value));
    }

    const graph = payload.dualGraph;
    if (graph && Array.isArray(graph.legs)) {
      graph.legs.forEach((leg) => {
        if (!leg || leg.label == null) return;
        const vertex = Number(leg.vertex);
        const spoke = leg.spoke && typeof leg.spoke === 'object' ? Number(leg.spoke.dir) : Number(leg.spoke);
        if (Number.isInteger(vertex) && Number.isInteger(spoke)) addDecoration(`${vertex}:${spoke}`, leg.label);
      });
    }

    if (graph && Array.isArray(graph.halfEdges)) {
      graph.halfEdges.forEach((halfEdge) => {
        if (!halfEdge || halfEdge.label == null) return;
        const key = halfEdge.key || (
          Number.isInteger(Number(halfEdge.vertex)) && Number.isInteger(Number(halfEdge.spoke))
            ? `${Number(halfEdge.vertex)}:${Number(halfEdge.spoke)}`
            : ''
        );
        addDecoration(key, halfEdge.label);
      });
    }

    return decorations;
  }

  // Motion uses explicit side pairs even for an implicit periodic grid.
  function motionBoard(payload) {
    if (payload.boundary === 'glued') return payload;
    const { rows, cols } = payload, lattice = LATTICES[payload.lattice];
    const gluedEdges = [];
    if (payload.boundary === 'wrapped') {
      for (let index = 0; index < rows * cols; index += 1) {
        const row = Math.floor(index / cols), col = index % cols;
        for (const dir of lattice.forwardDirs) {
          if (neighbor(row, col, dir, rows, cols, lattice, false)) continue;
          const next = neighbor(row, col, dir, rows, cols, lattice, true);
          const second = { index: indexOf(next.row, next.col, cols), dir: lattice.opposite[dir] };
          gluedEdges.push({ first: { index, dir }, second, group: dir });
        }
      }
    }
    return { ...payload, boundary: 'glued', gluedEdges, removedTiles: [], cutEdges: [] };
  }

  function importBackgroundBilliardState(payload) {
    const source = payload && typeof payload === 'object'
      ? (payload.backgroundBilliard || (payload.backgroundSpace && payload.backgroundSpace.billiard))
      : null;
    if (!source || typeof source !== 'object' || !geometry || !Array.isArray(geometry.cells)) return;
    const index = importedEndpointIndex(source.tile ?? source, state.rows, state.cols);
    if (index < 0 || !tileExists(index)) return;
    const cell = geometry.cells[index];
    if (!cell || !Number.isFinite(geometry.radius) || geometry.radius <= 0) return;
    const local = source.local || source.offset || source.position || {};
    const localX = Number(local.x);
    const localY = Number(local.y);
    if (!Number.isFinite(localX) || !Number.isFinite(localY)) return;
    const position = {
      x: cell.x + (localX * geometry.radius),
      y: cell.y + (localY * geometry.radius)
    };
    if (!pointInPolygon(position, tilePoints(cell.x, cell.y, geometry.radius * (1 + 1e-7)))) return;
    const direction = importBackgroundBilliardDirection(source);
    state.backgroundBilliard = {
      ...resetBackgroundBilliardState(),
      tileIndex: index,
      position,
      direction,
      aimPoint: direction ? {
        x: position.x + direction.x * normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength),
        y: position.y + direction.y * normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength)
      } : null,
      trailPoints: [{ tileIndex: index, x: position.x, y: position.y, colorMode: 'blue' }],
      trailColorMode: 'blue',
      launch: backgroundBilliardLaunchFromPosition(index, position, direction)
    };
    syncBackgroundBilliardControls();
  }

  function importBackgroundBilliardDirection(source) {
    if (!source || typeof source !== 'object') return null;
    if (source.direction && typeof source.direction === 'object') {
      const dx = Number(source.direction.x);
      const dy = Number(source.direction.y);
      if (Number.isFinite(dx) && Number.isFinite(dy) && Math.hypot(dx, dy) >= 0.001) {
        return normalizeVector(dx, dy, 1, 0);
      }
    }
    const angle = source.angleRadians != null ? Number(source.angleRadians) : (
      source.angleDegrees != null ? Number(source.angleDegrees) * Math.PI / 180 : Number(source.angle)
    );
    if (!Number.isFinite(angle)) return null;
    return normalizeVector(Math.cos(angle), Math.sin(angle), 1, 0);
  }

  function applyImportedView(view) {
    state.viewScale = 1;
    state.viewX = 0;
    state.viewY = 0;
    if (view && typeof view === 'object') {
      const scale = Number(view.scale);
      const x = Number(view.x);
      const y = Number(view.y);
      if (Number.isFinite(scale)) state.viewScale = clamp(scale, MIN_VIEW_SCALE, MAX_VIEW_SCALE);
      if (Number.isFinite(x)) state.viewX = x;
      if (Number.isFinite(y)) state.viewY = y;
    }
    normalizeViewOffset();
  }

  function clearBoard() {
    const shouldRestoreInputMode = !refs.diagramUnderbar && state.displayPickInputLocked && state.inputMode === 'pick';
    const returnMode = state.displayPickReturnMode || 'draw';
    clearDecorationClickTimer();
    state.tiles = Array(state.rows * state.cols).fill(null);
    if (!refs.diagramUnderbar) {
      state.removedTiles = new Set();
      state.cutEdges = new Set();
      state.gluedEdges = [];
    }
    clearGluedBoundaryHover();
    state.inputHoles = new Set();
    clearPendingGlueEdge();
    state.vertexDecorations = {};
    state.halfEdgeDecorations = {};
    state.standardDualGraphInput = null;
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
    state.backgroundHoverEdge = null;
    state.displayPick = false;
    state.showCusps = false;
    state.displayPickInputLocked = false;
    state.displayPickReturnMode = 'draw';
    state.backgroundOrientability = null;
    clearBackgroundBilliard(false);
    if (refs.displayPick) refs.displayPick.checked = false;
    if (refs.showCusps) refs.showCusps.checked = false;
    if (shouldRestoreInputMode) {
      state.inputMode = normalizeInputMode(returnMode);
      refs.inputMode.value = state.inputMode;
      updateInputModePanels();
      updateDrawModeControls();
    }
    updateInputModeLock();
    state.edits += 1;
    updateReport(false);
  }

  function vertexDecorationHitTest(clientX, clientY) {
    if (!isDecorationMode()) return -1;
    const hit = hitTest(clientX, clientY);
    return hit >= 0 && tileExists(hit) && isVertexTileValue(state.tiles[hit]) ? hit : -1;
  }

  function halfEdgeDecorationHitTest(clientX, clientY) {
    if (!isDecorationMode()) return null;
    const graphData = collectDualGraphData(analyze(), { requireSingleComponent: false });
    if (!graphData.isValid) return null;
    const point = clientPointToBoardPoint(clientX, clientY);
    const hitPadding = Math.max(7, geometry.radius * 0.18);
    let best = null;

    graphData.legs.forEach((leg, legIndex) => {
      const hit = halfEdgeDecorationHitGeometry(leg, point);
      if (!hit) return;
      const distance = hit.distance;
      if (distance > hitPadding) return;
      if (!best || distance < best.distance) {
        best = {
          leg,
          legIndex,
          key: halfEdgeDecorationKey(leg),
          distance,
          nearest: hit.nearest
        };
      }
    });

    return best;
  }

  function decorationHitFromPoint(clientX, clientY) {
    const halfEdgeHit = halfEdgeDecorationHitTest(clientX, clientY);
    if (halfEdgeHit) {
      return {
        type: 'half-edge',
        key: halfEdgeHit.key,
        legIndex: halfEdgeHit.legIndex
      };
    }
    const vertexIndex = vertexDecorationHitTest(clientX, clientY);
    return vertexIndex >= 0 ? { type: 'vertex', index: vertexIndex } : null;
  }

  function sameDecorationHit(left, right) {
    if (!left || !right) return left === right;
    if (left.type !== right.type) return false;
    if (left.type === 'half-edge') return left.key === right.key;
    return left.index === right.index;
  }

  function syncMainCanvasCursor() {
    if (!refs.canvas) return;
    if (loopState().surface && (state.backgroundAction === 'loops' || spaceView.role === 'mosaic-homology')) {
      const cursor = loopState().drawing ? 'crosshair' : loopState().drag ? 'grabbing' : loopState().hover ? 'grab' : 'default';
      refs.canvas.style.cursor = cursor;
      refs.homologyDisc.style.cursor = loopState().drawing ? 'default' : cursor;
      return;
    }
    if (isDecorationMode()) {
      refs.canvas.style.cursor = state.decorationHoverHit ? 'pointer' : 'default';
      return;
    }
    if (state.inputMode === 'background' && isBackgroundBilliardAction()) {
      refs.canvas.style.cursor = state.backgroundBilliard && state.backgroundBilliard.playing ? 'default' : 'crosshair';
      return;
    }
    if (state.inputMode === 'background' && state.backgroundHoverCusp) {
      refs.canvas.style.cursor = 'pointer';
      return;
    }
    if (state.inputMode === 'background' && isBackgroundBoundaryAction()) {
      refs.canvas.style.cursor = state.backgroundHoverEdge ? 'pointer' : 'default';
      return;
    }
    refs.canvas.style.cursor = '';
  }

  function vertexDecorationValue(index) {
    const value = Number(state.vertexDecorations[index]);
    return Number.isInteger(value) && value > 0 ? value : 0;
  }

  function normalizeVertexDecoration(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    return Math.max(0, Math.trunc(number));
  }

  function setVertexDecoration(index, value) {
    if (index < 0 || index >= state.tiles.length || !isVertexTileValue(state.tiles[index])) return false;
    const next = normalizeVertexDecoration(value);
    const current = vertexDecorationValue(index);
    if (next === current) return false;
    if (next > 0) state.vertexDecorations[index] = next;
    else delete state.vertexDecorations[index];
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function changeVertexDecoration(index, delta) {
    return setVertexDecoration(index, Math.max(0, vertexDecorationValue(index) + delta));
  }

  function halfEdgeDecorationValue(key) {
    const value = state.halfEdgeDecorations[key];
    return value == null ? '' : String(value);
  }

  function setHalfEdgeDecoration(key, label) {
    if (!key) return false;
    const next = normalizeHalfEdgeDecoration(label);
    const current = halfEdgeDecorationValue(key);
    if (next === current) return false;
    if (next) state.halfEdgeDecorations[key] = next;
    else delete state.halfEdgeDecorations[key];
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function assignNextHalfEdgeDecoration(key) {
    const graphData = collectDualGraphData(analyze(), { requireSingleComponent: false });
    if (!graphData.isValid) return false;
    const labels = orderedHalfEdgeLabels(graphData.legs.length, state.halfEdgeLabelStyle);
    const used = new Set(Object.values(state.halfEdgeDecorations).map((label) => String(label)));
    const next = labels.find((label) => !used.has(label)) || labels[0] || '1';
    return setHalfEdgeDecoration(key, next);
  }

  function scheduleDecorationClick(hit) {
    clearDecorationClickTimer();
    decorationClickTimer = window.setTimeout(() => {
      decorationClickTimer = null;
      if (!hit) return;
      if (hit.type === 'half-edge') {
        assignNextHalfEdgeDecoration(hit.key);
      } else if (hit.type === 'vertex') {
        changeVertexDecoration(hit.index, 1);
      }
    }, 300);
  }

  function clearDecorationClickTimer() {
    if (decorationClickTimer !== null) window.clearTimeout(decorationClickTimer);
    decorationClickTimer = null;
  }

  function handleVertexDecorationDoubleClick(event) {
    if (!isDecorationMode()) return false;
    event.preventDefault();
    clearDecorationClickTimer();
    const halfEdgeHit = halfEdgeDecorationHitTest(event.clientX, event.clientY);
    if (halfEdgeHit) {
      const current = halfEdgeDecorationValue(halfEdgeHit.key);
      const input = window.prompt('Half-edge label', current);
      if (input == null) return true;
      setHalfEdgeDecoration(halfEdgeHit.key, input);
      refs.statusLine.classList.remove('mosaic-status-bad');
      return true;
    }

    const hit = vertexDecorationHitTest(event.clientX, event.clientY);
    if (hit < 0) return true;
    const current = vertexDecorationValue(hit);
    const input = window.prompt('Vertex decoration', String(current));
    if (input == null) return true;
    const trimmed = input.trim();
    if (!/^\d+$/.test(trimmed)) {
      refs.statusLine.textContent = 'decoration must be a non-negative integer';
      refs.statusLine.classList.add('mosaic-status-bad');
      return true;
    }
    refs.statusLine.classList.remove('mosaic-status-bad');
    setVertexDecoration(hit, Number(trimmed));
    return true;
  }

  function handleCanvasDoubleClick(event) {
    return handleVertexDecorationDoubleClick(event);
  }

  function pruneVertexDecorations() {
    Object.keys(state.vertexDecorations).forEach((key) => {
      const index = Number(key);
      if (!Number.isInteger(index) || !isVertexTileValue(state.tiles[index]) || vertexDecorationValue(index) === 0) {
        delete state.vertexDecorations[key];
      }
    });
  }

  function pruneHalfEdgeDecorations(graphData = null) {
    const data = graphData || collectDualGraphData(analyze(), { requireSingleComponent: false });
    if (!data.isValid) {
      state.halfEdgeDecorations = {};
      return;
    }
    const validKeys = new Set(data.legs.map(halfEdgeDecorationKey));
    Object.keys(state.halfEdgeDecorations).forEach((key) => {
      const value = normalizeHalfEdgeDecoration(state.halfEdgeDecorations[key]);
      if (!validKeys.has(key) || !value) delete state.halfEdgeDecorations[key];
      else state.halfEdgeDecorations[key] = value;
    });
  }

  function randomizeHalfEdgeDecorations() {
    const graphData = collectDualGraphData(analyze(), { requireSingleComponent: false });
    if (!graphData.isValid || !graphData.legs.length) return;
    pruneHalfEdgeDecorations(graphData);
    const legs = graphData.legs.slice();
    const remaining = legs.filter((leg) => !halfEdgeDecorationValue(halfEdgeDecorationKey(leg)));
    const targets = remaining.length ? remaining : legs;
    const labels = orderedHalfEdgeLabels(graphData.legs.length, state.halfEdgeLabelStyle);
    const used = remaining.length
      ? new Set(Object.values(state.halfEdgeDecorations).map((label) => String(label)))
      : new Set();
    const available = labels.filter((label) => !used.has(label));
    const shuffled = shuffleArray(available);
    targets.forEach((leg, index) => {
      const label = shuffled[index] || labels[index] || String(index + 1);
      state.halfEdgeDecorations[halfEdgeDecorationKey(leg)] = label;
    });
    state.edits += 1;
    updateReport(false);
  }

  function clearSelectedDecorations() {
    const clearVertex = !!(refs.clearVertexDecorations && refs.clearVertexDecorations.checked);
    const clearHalfEdge = !!(refs.clearHalfEdgeDecorations && refs.clearHalfEdgeDecorations.checked);
    if (!clearVertex && !clearHalfEdge) return;
    let changed = false;
    if (clearVertex && Object.keys(state.vertexDecorations).length) {
      state.vertexDecorations = {};
      changed = true;
    }
    if (clearHalfEdge && Object.keys(state.halfEdgeDecorations).length) {
      state.halfEdgeDecorations = {};
      changed = true;
    }
    if (!changed) return;
    state.edits += 1;
    updateReport(false);
  }

  function halfEdgeDecorationKey(leg) {
    if (leg && leg.key) return String(leg.key);
    return `${leg.vertex}:${leg.spoke}`;
  }

  function normalizeHalfEdgeDecoration(value) {
    return String(value == null ? '' : value).trim();
  }

  function orderedHalfEdgeLabels(count, style) {
    const labelStyle = normalizeHalfEdgeLabelStyle(style);
    return Array.from({ length: Math.max(0, count) }, (_, index) => halfEdgeLabelForIndex(index, labelStyle));
  }

  function halfEdgeLabelForIndex(index, style) {
    if (style === 'letter') return alphabeticLabel(index);
    if (style === 'point') return `p${index + 1}`;
    if (style === 'roman') return romanLabel(index + 1);
    return String(index + 1);
  }

  function alphabeticLabel(index) {
    let value = Math.max(0, Math.trunc(index));
    let label = '';
    do {
      label = String.fromCharCode(97 + (value % 26)) + label;
      value = Math.floor(value / 26) - 1;
    } while (value >= 0);
    return label;
  }

  function romanLabel(value) {
    let remaining = Math.max(1, Math.trunc(value));
    const parts = [
      [1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'],
      [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'],
      [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']
    ];
    let label = '';
    parts.forEach(([amount, text]) => {
      while (remaining >= amount) {
        label += text;
        remaining -= amount;
      }
    });
    return label;
  }

  function halfEdgeDecorationMarkPoint(leg) {
    const end = halfEdgeDecorationEnd(leg);
    const cell = end && geometry && geometry.cells[end.index];
    if (!cell) return null;
    return edgePoint(cell.x, cell.y, end.dir, edgeConnectionDistance(geometry.radius));
  }

  function halfEdgeDecorationLabelPoint(leg) {
    const mark = halfEdgeDecorationMarkPoint(leg);
    if (!mark) return null;
    const end = halfEdgeDecorationEnd(leg);
    const angle = getLattice().angles[end.dir];
    const distance = Math.max(12, geometry.radius * 0.24);
    return {
      x: mark.x + Math.cos(angle) * distance,
      y: mark.y + Math.sin(angle) * distance
    };
  }

  function halfEdgeDecorationEnd(leg) {
    if (!leg || !leg.path || !leg.path.length) return null;
    const last = leg.path[leg.path.length - 1];
    if (
      last
      && isVertexTileValue(state.tiles[last.index])
      && !vertexTileHasSpoke(last.index, last.dir)
      && leg.path.length > 1
    ) {
      return leg.path[leg.path.length - 2];
    }
    return last;
  }

  function halfEdgeDecorationHitGeometry(leg, point) {
    const end = halfEdgeDecorationEnd(leg);
    const mark = halfEdgeDecorationMarkPoint(leg);
    const cell = end && geometry && geometry.cells[end.index];
    if (!point || !mark || !cell) return null;
    const segmentStart = {
      x: cell.x + ((mark.x - cell.x) * 0.58),
      y: cell.y + ((mark.y - cell.y) * 0.58)
    };
    const projection = projectPointToSegment(point, segmentStart, mark);
    return {
      nearest: projection.point,
      distance: Math.min(
        Math.hypot(point.x - mark.x, point.y - mark.y),
        projection.distance
      )
    };
  }

  function clearStandardDualGraphInput() {
    if (state.standardDualGraphInput) state.standardDualGraphInput = null;
  }

  function isGluedBoundaryMode() {
    return state.boundaryMode === 'glued';
  }

  function tileExists(index) {
    return Number.isInteger(index)
      && index >= 0
      && index < state.rows * state.cols
      && (!isGluedBoundaryMode() || !state.removedTiles.has(index));
  }

  function cloneRemovedTileSet() {
    return state.removedTiles instanceof Set ? new Set(state.removedTiles) : new Set();
  }

  function cloneInputHoleSet() {
    return state.inputHoles instanceof Set ? new Set(state.inputHoles) : new Set();
  }

  function cloneCutEdgeSet() {
    return state.cutEdges instanceof Set ? new Set(state.cutEdges) : new Set();
  }

  function cloneGluedEdges() {
    return Array.isArray(state.gluedEdges)
      ? state.gluedEdges
        .map((pair) => {
          const orientation = normalizeGluePairOrientation(pair);
          return {
            first: cloneBoundaryEdge(pair.first),
            second: cloneBoundaryEdge(pair.second),
            group: normalizeGlueGroup(pair.group),
            reversed: orientation.reversed,
            firstArrowReversed: orientation.firstArrowReversed,
            secondArrowReversed: orientation.secondArrowReversed
          };
        })
        .filter((pair) => pair.first && pair.second)
      : [];
  }

  function cutEdgeKey(leftIndex, rightIndex) {
    const left = Number(leftIndex);
    const right = Number(rightIndex);
    if (!Number.isInteger(left) || !Number.isInteger(right) || left === right) return '';
    return left < right ? `${left}:${right}` : `${right}:${left}`;
  }

  function parseCutEdgeKey(key) {
    const match = /^(\d+):(\d+)$/.exec(String(key || ''));
    if (!match) return null;
    return {
      left: Number(match[1]),
      right: Number(match[2])
    };
  }

  function hasCutEdgeBetween(leftIndex, rightIndex) {
    return isGluedBoundaryMode()
      && state.cutEdges instanceof Set
      && state.cutEdges.has(cutEdgeKey(leftIndex, rightIndex));
  }

  function cloneBoundaryEdge(edge) {
    if (!edge) return null;
    const index = Number(edge.index);
    const dir = Number(edge.dir);
    const sides = getLattice().sides;
    if (!Number.isInteger(index) || index < 0 || index >= state.rows * state.cols) return null;
    if (!Number.isInteger(dir)) return null;
    return {
      index,
      dir: normalizeDir(dir, sides)
    };
  }

  function boundaryEdgeKey(edge) {
    const normalized = cloneBoundaryEdge(edge);
    return normalized ? `${normalized.index}:${normalized.dir}` : '';
  }

  function sameBoundaryEdge(left, right) {
    return boundaryEdgeKey(left) === boundaryEdgeKey(right);
  }

  function gluedBoundaryHoverAtClientPoint(clientX, clientY) {
    if (!isGluedBoundaryMode()) return null;
    const pairs = cloneGluedEdges();
    if (state.showGlueFlaps) {
      const flapHit = glueFlapHoverAtBoardPoint(clientPointToBoardPoint(clientX, clientY), pairs);
      if (flapHit) return flapHit;
    }
    const edge = boundaryEdgeHitTest(clientX, clientY);
    if (!edge) return null;
    const edgeKey = boundaryEdgeKey(edge);
    const pairIndex = pairs.findIndex((pair) => (
      boundaryEdgeKey(pair.first) === edgeKey || boundaryEdgeKey(pair.second) === edgeKey
    ));
    if (pairIndex < 0) return null;
    return {
      edgeKey,
      pairIndex,
      group: gluePairGroup(pairs[pairIndex], pairIndex)
    };
  }

  function glueFlapHoverAtBoardPoint(point, pairs = cloneGluedEdges()) {
    if (!point || !geometry || !Array.isArray(pairs)) return null;
    const tolerance = Math.max(3, geometry.radius * 0.12);
    const targetsOnHover = state.glueFlapTargetOnHover !== false;
    const activeHover = state.gluedHover;
    const combinedGroups = new Set();
    let best = null;
    glueFlapIndexedGroups(pairs).forEach((entries, group) => {
      const combined = straightGlueFlapGroupGeometry(entries);
      if (!combined) return;
      combinedGroups.add(group);
      const targetVisible = !targetsOnHover || (activeHover && activeHover.group === group);
      const members = [
        { flap: combined.first, side: 'first', placeholder: false },
        { flap: combined.second, side: 'second', placeholder: !targetVisible }
      ];
      members.forEach(({ flap, side, placeholder }) => {
        const score = placeholder
          ? glueFlapTargetPlaceholderHitScore(point, flap, tolerance)
          : glueFlapHitScore(point, flap, tolerance);
        if (score == null || (best && best.score <= score)) return;
        const nearest = entries.reduce((closest, entry) => {
          const segment = boundaryEdgeSegment(entry.pair[side]);
          if (!segment) return closest;
          const distance = projectPointToSegment(point, segment.start, segment.end).distance;
          return !closest || distance < closest.distance ? { entry, distance } : closest;
        }, null);
        if (!nearest) return;
        best = {
          edgeKey: boundaryEdgeKey(nearest.entry.pair[side]),
          pairIndex: nearest.entry.pairIndex,
          group,
          score
        };
      });
    });
    pairs.forEach((pair, pairIndex) => {
      const group = gluePairGroup(pair, pairIndex);
      if (combinedGroups.has(group)) return;
      const targetVisible = !targetsOnHover || (
        activeHover
        && activeHover.group === group
        && activeHover.pairIndex === pairIndex
      );
      const members = [
        { edge: pair.first, outward: true, placeholder: false },
        { edge: pair.second, outward: false, placeholder: !targetVisible }
      ];
      members.forEach((member) => {
        const flap = glueFlapGeometry(member.edge, member.outward);
        if (!flap) return;
        const score = member.placeholder
          ? glueFlapTargetPlaceholderHitScore(point, flap, tolerance)
          : glueFlapHitScore(point, flap, tolerance);
        if (score == null) return;
        if (best && best.score <= score) return;
        best = {
          edgeKey: boundaryEdgeKey(member.edge),
          pairIndex,
          group,
          score
        };
      });
    });
    if (!best) return null;
    return {
      edgeKey: best.edgeKey,
      pairIndex: best.pairIndex,
      group: best.group
    };
  }

  function glueFlapHitScore(point, flap, tolerance) {
    if (!flap || !Array.isArray(flap.points)) return null;
    if (pointInPolygon(point, flap.points)) return 0;
    let distance = Infinity;
    flap.points.forEach((start, index) => {
      const end = flap.points[(index + 1) % flap.points.length];
      distance = Math.min(distance, projectPointToSegment(point, start, end).distance);
    });
    return distance <= tolerance ? distance : null;
  }

  function glueFlapTargetPlaceholderHitScore(point, flap, tolerance) {
    if (!flap || !flap.segment) return null;
    const distance = projectPointToSegment(point, flap.segment.start, flap.segment.end).distance;
    return distance <= tolerance ? distance : null;
  }

  function sameGluedBoundaryHover(left, right) {
    return !!left && !!right
      ? left.edgeKey === right.edgeKey && left.pairIndex === right.pairIndex && left.group === right.group
      : left === right;
  }

  function updateGluedBoundaryHover(clientX, clientY) {
    const next = gluedBoundaryHoverAtClientPoint(clientX, clientY);
    if (sameGluedBoundaryHover(next, state.gluedHover)) return false;
    state.gluedHover = next;
    return true;
  }

  function clearGluedBoundaryHover() {
    if (!state.gluedHover) return false;
    state.gluedHover = null;
    return true;
  }

  function activeGluedBoundaryHover(pairs) {
    const hover = state.gluedHover;
    if (!hover || !Number.isInteger(hover.pairIndex) || !Array.isArray(pairs)) return null;
    const pair = pairs[hover.pairIndex];
    if (!pair || gluePairGroup(pair, hover.pairIndex) !== hover.group) return null;
    const matches = boundaryEdgeKey(pair.first) === hover.edgeKey || boundaryEdgeKey(pair.second) === hover.edgeKey;
    return matches ? hover : null;
  }

  function gluedPairKey(pair) {
    if (!pair) return '';
    const first = boundaryEdgeKey(pair.first);
    const second = boundaryEdgeKey(pair.second);
    if (!first || !second) return '';
    return first < second ? `${first}|${second}` : `${second}|${first}`;
  }

  function normalizeGlueGroup(group) {
    const value = Number(group);
    return Number.isInteger(value) && value >= 0 ? value : null;
  }

  function normalizeBooleanFlag(value) {
    if (value === true || value === 1) return true;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      return normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on';
    }
    return false;
  }

  function normalizeGluePairReversed(pair) {
    if (!pair || typeof pair !== 'object') return false;
    if (Object.prototype.hasOwnProperty.call(pair, 'reversed')) return normalizeBooleanFlag(pair.reversed);
    return pair.orientation === 'reversed';
  }

  function normalizeGluePairOrientation(pair) {
    const reversed = normalizeGluePairReversed(pair);
    const hasFirstArrow = !!(pair && typeof pair === 'object'
      && Object.prototype.hasOwnProperty.call(pair, 'firstArrowReversed'));
    const hasSecondArrow = !!(pair && typeof pair === 'object'
      && Object.prototype.hasOwnProperty.call(pair, 'secondArrowReversed'));
    const firstArrowReversed = hasFirstArrow ? normalizeBooleanFlag(pair.firstArrowReversed) : reversed;
    const secondArrowReversed = hasSecondArrow ? normalizeBooleanFlag(pair.secondArrowReversed) : !reversed;
    return {
      reversed,
      firstArrowReversed,
      secondArrowReversed
    };
  }

  function gluePairFirstArrowReversed(pair) {
    return normalizeGluePairOrientation(pair).firstArrowReversed;
  }

  function gluePairSecondArrowReversed(pair) {
    return normalizeGluePairOrientation(pair).secondArrowReversed;
  }

  function nextGlueGroup() {
    const groups = cloneGluedEdges()
      .map((pair) => normalizeGlueGroup(pair.group))
      .filter((group) => group != null);
    return groups.length ? Math.max(...groups) + 1 : 0;
  }

  function gluedBoundaryPartner(index, dir) {
    const key = boundaryEdgeKey({ index, dir });
    if (!key) return null;
    for (const pair of cloneGluedEdges()) {
      const firstKey = boundaryEdgeKey(pair.first);
      const secondKey = boundaryEdgeKey(pair.second);
      if (firstKey === key) return cloneBoundaryEdge(pair.second);
      if (secondKey === key) return cloneBoundaryEdge(pair.first);
    }
    return null;
  }

  function isValidBoundaryEdge(edge, rows = state.rows, cols = state.cols) {
    if (!edge) return false;
    const index = Number(edge.index);
    const dir = normalizeDir(edge.dir, getLattice().sides);
    const total = rows * cols;
    if (!Number.isInteger(index) || index < 0 || index >= total) return false;
    if (!Number.isInteger(dir)) return false;
    if (rows === state.rows && cols === state.cols && !tileExists(index)) return false;
    const row = Math.floor(index / cols);
    const col = index % cols;
    const next = neighbor(row, col, dir, rows, cols, getLattice(), false);
    if (!next) return true;
    const nextIndex = indexOf(next.row, next.col, cols);
    if (rows === state.rows && cols === state.cols) {
      return !tileExists(nextIndex) || hasCutEdgeBetween(index, nextIndex);
    }
    return false;
  }

  function isGluedBoundaryEdge(index, dir) {
    return !!gluedBoundaryPartner(index, dir);
  }

  function hasGluedBoundaryPairs() {
    return cloneGluedEdges().length > 0;
  }

  function clearPendingGlueEdge() {
    state.pendingGlueEdge = null;
    state.pendingGlueChains = null;
    state.backgroundGlueWarning = '';
    if (state.backgroundGlueFlicker && state.backgroundGlueFlicker.frame != null) {
      window.cancelAnimationFrame(state.backgroundGlueFlicker.frame);
    }
    state.backgroundGlueFlicker = null;
  }

  function removeGluedEdgesForBoundaryEdge(edge) {
    const key = boundaryEdgeKey(edge);
    if (!key) return;
    if (Array.isArray(state.gluedEdges) && state.gluedEdges.length) {
      state.gluedEdges = state.gluedEdges.filter((pair) => (
        boundaryEdgeKey(pair.first) !== key && boundaryEdgeKey(pair.second) !== key
      ));
    }
    if (state.pendingGlueEdge && boundaryEdgeKey(state.pendingGlueEdge) === key) clearPendingGlueEdge();
    if (state.pendingGlueChains && edgeInGlueChains(edge, state.pendingGlueChains)) clearPendingGlueEdge();
  }

  function removeGluedEdgesForTile(index) {
    if (Array.isArray(state.gluedEdges) && state.gluedEdges.length) {
      state.gluedEdges = state.gluedEdges.filter((pair) => (
        pair.first.index !== index && pair.second.index !== index
      ));
    }
    if (state.pendingGlueEdge && state.pendingGlueEdge.index === index) clearPendingGlueEdge();
    if (state.pendingGlueChains && (
      (state.pendingGlueChains.first || []).some((edge) => edge.index === index)
      || (state.pendingGlueChains.second || []).some((edge) => edge.index === index)
    )) clearPendingGlueEdge();
  }

  function pruneGluedEdges() {
    if (!Array.isArray(state.gluedEdges) || !state.gluedEdges.length) {
      state.gluedEdges = [];
      return;
    }
    const seen = new Set();
    state.gluedEdges = state.gluedEdges
      .map((pair) => {
        const first = cloneBoundaryEdge(pair.first);
        const second = cloneBoundaryEdge(pair.second);
        if (!first || !second) return null;
        if (sameBoundaryEdge(first, second)) return null;
        if (!isValidBoundaryEdge(first) || !isValidBoundaryEdge(second)) return null;
        const key = gluedPairKey({ first, second });
        if (!key || seen.has(key)) return null;
        seen.add(key);
        const orientation = normalizeGluePairOrientation(pair);
        return {
          first,
          second,
          group: normalizeGlueGroup(pair.group),
          reversed: orientation.reversed,
          firstArrowReversed: orientation.firstArrowReversed,
          secondArrowReversed: orientation.secondArrowReversed
        };
      })
      .filter(Boolean);
    if (state.pendingGlueEdge && !isValidBoundaryEdge(state.pendingGlueEdge)) clearPendingGlueEdge();
    prunePendingGlueChains();
  }

  function prunePendingGlueChains() {
    const chains = state.pendingGlueChains;
    if (!chains) return;
    const first = (chains.first || []).filter((edge) => isValidBoundaryEdge(edge));
    const second = (chains.second || []).filter((edge) => isValidBoundaryEdge(edge));
    if (!first.length && !second.length) {
      clearPendingGlueEdge();
      return;
    }
    chains.first = first;
    chains.second = second;
    if (!chains.first.length) chains.phase = 'first';
    else if (chains.second.length) chains.phase = 'second';
  }

  function isValidCutEdgeKey(key, rows = state.rows, cols = state.cols) {
    const parsed = parseCutEdgeKey(key);
    if (!parsed) return false;
    const total = rows * cols;
    if (parsed.left < 0 || parsed.left >= total || parsed.right < 0 || parsed.right >= total) return false;
    const lattice = getLattice();
    const leftRow = Math.floor(parsed.left / cols);
    const leftCol = parsed.left % cols;
    for (let dir = 0; dir < lattice.sides; dir += 1) {
      const next = neighbor(leftRow, leftCol, dir, rows, cols, lattice, false);
      if (next && indexOf(next.row, next.col, cols) === parsed.right) return true;
    }
    return false;
  }

  function removeCutEdgesForTile(index) {
    if (state.cutEdges instanceof Set && state.cutEdges.size > 0) {
      state.cutEdges.forEach((key) => {
        const parsed = parseCutEdgeKey(key);
        if (parsed && (parsed.left === index || parsed.right === index)) state.cutEdges.delete(key);
      });
    }
    removeGluedEdgesForTile(index);
  }

  function pruneCutEdges() {
    if (state.cutEdges instanceof Set && state.cutEdges.size > 0) {
      state.cutEdges.forEach((key) => {
        const parsed = parseCutEdgeKey(key);
        if (!parsed || !isValidCutEdgeKey(key) || !tileExists(parsed.left) || !tileExists(parsed.right)) {
          state.cutEdges.delete(key);
        }
      });
    }
    pruneGluedEdges();
  }

  function clearTileForRemoval(index) {
    if (index < 0 || index >= state.tiles.length) return;
    state.tiles[index] = null;
    if (state.inputHoles instanceof Set) state.inputHoles.delete(index);
    delete state.vertexDecorations[index];
    removeCutEdgesForTile(index);
    removeGluedEdgesForTile(index);
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
    state.backgroundHoverEdge = null;
  }

  function clearRemovedTileContents() {
    if (!isGluedBoundaryMode()) return;
    cloneRemovedTileSet().forEach((index) => {
      if (index < 0 || index >= state.tiles.length) return;
      state.tiles[index] = null;
      if (state.inputHoles instanceof Set) state.inputHoles.delete(index);
      delete state.vertexDecorations[index];
      removeCutEdgesForTile(index);
      removeGluedEdgesForTile(index);
    });
    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
  }

  function pruneInputHoles() {
    if (!(state.inputHoles instanceof Set)) {
      state.inputHoles = new Set();
      return;
    }
    const next = new Set();
    state.inputHoles.forEach((index) => {
      if (Number.isInteger(index) && index >= 0 && index < state.rows * state.cols && !state.removedTiles.has(index)) {
        next.add(index);
      }
    });
    state.inputHoles = next;
  }

  function toggleInputHole(index, options = {}) {
    if (!isGluedBoundaryMode() || index < 0 || index >= state.rows * state.cols) return false;
    if (state.removedTiles.has(index)) return false;
    clearBackgroundBilliard(false);
    clearStandardDualGraphInput();
    if (!(state.inputHoles instanceof Set)) state.inputHoles = new Set();
    if (state.inputHoles.has(index)) state.inputHoles.delete(index);
    else state.inputHoles.add(index);
    state.edits += 1;
    if (options.update !== false) updateReport(false);
    return true;
  }

  function toggleBackgroundTile(index) {
    if (!isGluedBoundaryMode() || index < 0 || index >= state.rows * state.cols) return false;
    clearBackgroundBilliard(false);
    clearStandardDualGraphInput();
    const removing = !state.removedTiles.has(index);
    if (removing) {
      state.removedTiles.add(index);
      clearTileForRemoval(index);
    } else {
      state.removedTiles.delete(index);
    }
    pruneGluedEdges();
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function toggleBackgroundBoundary(edge) {
    if (!isGluedBoundaryMode() || !edge) return false;
    const key = cutEdgeKey(edge.index, edge.nextIndex);
    if (!key) return false;
    if (!tileExists(edge.index) || !tileExists(edge.nextIndex)) return false;
    clearBackgroundBilliard(false);
    clearStandardDualGraphInput();
    if (state.cutEdges.has(key)) {
      state.cutEdges.delete(key);
    } else {
      removeGluedEdgesForBoundaryEdge({ index: edge.index, dir: edge.dir });
      removeGluedEdgesForBoundaryEdge({ index: edge.nextIndex, dir: getLattice().opposite[edge.dir] });
      state.cutEdges.add(key);
    }
    state.backgroundHoverEdge = null;
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function toggleGlueBoundary(edge) {
    if (!isGluedBoundaryMode() || !edge) return false;
    const boundaryEdge = {
      index: edge.index,
      dir: edge.dir
    };
    if (!isValidBoundaryEdge(boundaryEdge)) return false;
    clearBackgroundBilliard(false);
    clearStandardDualGraphInput();

    const existingPair = gluedPairForBoundaryEdge(boundaryEdge);
    if (existingPair) {
      state.gluedEdges = cloneGluedEdges().filter((pair) => gluedPairKey(pair) !== gluedPairKey(existingPair));
      if (state.pendingGlueEdge && (
        sameBoundaryEdge(state.pendingGlueEdge, existingPair.first)
        || sameBoundaryEdge(state.pendingGlueEdge, existingPair.second)
      )) clearPendingGlueEdge();
      state.backgroundHoverEdge = null;
      pruneHalfEdgeDecorations();
      state.edits += 1;
      updateReport(false);
      return true;
    }

    if (!state.pendingGlueEdge || !isValidBoundaryEdge(state.pendingGlueEdge)) {
      state.pendingGlueEdge = cloneBoundaryEdge(boundaryEdge);
      state.backgroundHoverEdge = null;
      updateReport(false);
      return true;
    }

    if (sameBoundaryEdge(state.pendingGlueEdge, boundaryEdge)) {
      clearPendingGlueEdge();
      state.backgroundHoverEdge = null;
      updateReport(false);
      return true;
    }

    const first = cloneBoundaryEdge(state.pendingGlueEdge);
    const second = cloneBoundaryEdge(boundaryEdge);
    if (!first || !second) {
      clearPendingGlueEdge();
      updateReport(false);
      return false;
    }

    removeGluedEdgesForBoundaryEdge(first);
    removeGluedEdgesForBoundaryEdge(second);
    state.gluedEdges.push({
      first,
      second,
      group: nextGlueGroup(),
      reversed: false,
      firstArrowReversed: false,
      secondArrowReversed: true
    });
    clearPendingGlueEdge();
    pruneGluedEdges();
    state.backgroundHoverEdge = null;
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function gluedPairForBoundaryEdge(edge) {
    const key = boundaryEdgeKey(edge);
    if (!key) return null;
    return cloneGluedEdges().find((pair) => (
      boundaryEdgeKey(pair.first) === key || boundaryEdgeKey(pair.second) === key
    )) || null;
  }

  function toggleGlueBoundaryMulti(edge) {
    if (!isGluedBoundaryMode() || !edge) return false;
    const boundaryEdge = cloneBoundaryEdge({ index: edge.index, dir: edge.dir });
    if (!boundaryEdge || !isValidBoundaryEdge(boundaryEdge)) return false;
    clearBackgroundBilliard(false);
    clearStandardDualGraphInput();

    const existingPair = gluedPairForBoundaryEdge(boundaryEdge);
    if (existingPair && !hasPendingGlueChains()) {
      state.gluedEdges = cloneGluedEdges().filter((pair) => gluedPairKey(pair) !== gluedPairKey(existingPair));
      state.backgroundHoverEdge = null;
      pruneHalfEdgeDecorations();
      state.edits += 1;
      updateReport(false);
      return true;
    }
    if (!isUngluedBackgroundBoundaryEdge(boundaryEdge)) return false;

    const chains = ensurePendingGlueChains();
    updatePendingGlueChainFromClick(chains, boundaryEdge);
    state.backgroundHoverEdge = null;
    syncBackgroundModeControls();
    updateReport(false);
    return true;
  }

  function reverseGluedBoundaryGroupAt(edge) {
    if (!edge || !hasGluedBoundaryPairs()) return false;
    const pairs = cloneGluedEdges();
    const hitKey = boundaryEdgeKey({ index: edge.index, dir: edge.dir });
    const hitIndex = pairs.findIndex((pair) => (
      boundaryEdgeKey(pair.first) === hitKey || boundaryEdgeKey(pair.second) === hitKey
    ));
    if (hitIndex < 0) return false;
    const hitSide = boundaryEdgeKey(pairs[hitIndex].first) === hitKey ? 'first' : 'second';
    const group = gluePairGroup(pairs[hitIndex], hitIndex);
    const groupPairs = pairs
      .map((pair, index) => ({ pair, index }))
      .filter((entry) => gluePairGroup(entry.pair, entry.index) === group);
    if (!groupPairs.length) return false;
    const nextReversed = !groupPairs.some((entry) => entry.pair.reversed);
    const nextEdges = groupPairs.map((entry) => cloneBoundaryEdge(entry.pair[hitSide])).reverse();
    groupPairs.forEach((entry, index) => {
      let firstArrowReversed = gluePairFirstArrowReversed(entry.pair);
      let secondArrowReversed = gluePairSecondArrowReversed(entry.pair);
      entry.pair[hitSide] = nextEdges[index];
      if (hitSide === 'first') firstArrowReversed = !firstArrowReversed;
      else secondArrowReversed = !secondArrowReversed;
      entry.pair.firstArrowReversed = firstArrowReversed;
      entry.pair.secondArrowReversed = secondArrowReversed;
      entry.pair.reversed = nextReversed;
    });
    clearBackgroundBilliard(false);
    clearStandardDualGraphInput();
    state.gluedEdges = pairs;
    pruneGluedEdges();
    state.backgroundHoverEdge = null;
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function beginSecondGlueBoundaryChain() {
    if (!isGluedBoundaryMode() || !isBackgroundGlueAction() || !state.backgroundMultiEdges) return;
    const chains = state.pendingGlueChains;
    const firstCount = chains && Array.isArray(chains.first) ? chains.first.length : 0;
    if (!chains || firstCount === 0) return;
    if (chains.phase === 'second') {
      commitPendingGlueChains(chains);
      return;
    }
    chains.phase = 'second';
    chains.second = [];
    chains.secondStart = null;
    chains.secondReversed = !!state.backgroundChainReversed;
    state.backgroundHoverEdge = null;
    syncBackgroundModeControls();
    updateReport(false);
  }

  function selectBackgroundCusp(hit) {
    if (!hit || !hit.id) return false;
    state.selectedBackgroundCusp = state.selectedBackgroundCusp === hit.id ? null : hit.id;
    state.backgroundHoverCusp = hit;
    updateReport(false);
    return true;
  }

  function ensurePendingGlueChains() {
    if (!state.pendingGlueChains) {
      state.pendingGlueChains = {
        phase: 'first',
        first: [],
        second: [],
        firstStart: null,
        secondStart: null,
        firstReversed: !!state.backgroundChainReversed,
        secondReversed: !!state.backgroundChainReversed
      };
    }
    return state.pendingGlueChains;
  }

  function hasPendingGlueChains() {
    const chains = state.pendingGlueChains;
    return !!(chains && (
      (Array.isArray(chains.first) && chains.first.length)
      || (Array.isArray(chains.second) && chains.second.length)
    ));
  }

  function updatePendingGlueChainFromClick(chains, edge) {
    if (!chains || !edge) return false;
    const phase = chains.phase === 'second' ? 'second' : 'first';
    const startKey = phase === 'second' ? 'secondStart' : 'firstStart';
    const chainKey = phase === 'second' ? 'second' : 'first';
    const existingChain = Array.isArray(chains[chainKey]) ? chains[chainKey] : [];

    if (!chains[startKey] || !existingChain.length) {
      setPendingGlueChainStart(chains, phase, edge);
      return true;
    }

    const lengthDelta = pendingGlueChainLengthDelta(existingChain, edge);
    if (lengthDelta !== 0) {
      applyPendingGlueChainLengthDelta(lengthDelta);
      return true;
    }

    if (updatePendingGlueChainDirectionFromClick(existingChain, edge)) {
      rebuildPendingGlueChainsFromSettings();
      return true;
    }

    if (existingChain.length === 1) {
      const expectedForward = nextBackgroundBoundaryComponentEdge(existingChain[0]);
      const expectedBackward = previousBackgroundBoundaryComponentEdge(existingChain[0]);
      if (sameBoundaryEdge(edge, expectedForward) || sameBoundaryEdge(edge, expectedBackward)) {
        state.backgroundChainReversed = sameBoundaryEdge(edge, expectedBackward);
        state.backgroundChainLength = normalizeBackgroundChainLength(2);
        rebuildPendingGlueChainsFromSettings();
        return true;
      }
    }

    setPendingGlueChainStart(chains, phase, edge);
    return true;
  }

  function updatePendingGlueChainDirectionFromClick(chain, edge) {
    if (!Array.isArray(chain) || !chain.length || !edge) return false;
    const start = chain[0];
    const currentReversed = activePendingGlueChainReversed();
    const forward = nextBackgroundBoundaryComponentEdge(start);
    const backward = previousBackgroundBoundaryComponentEdge(start);
    if (currentReversed && sameBoundaryEdge(edge, forward)) {
      setActivePendingGlueChainReversed(false);
      if (state.backgroundChainLength < 2) state.backgroundChainLength = normalizeBackgroundChainLength(2);
      return true;
    }
    if (!currentReversed && sameBoundaryEdge(edge, backward)) {
      setActivePendingGlueChainReversed(true);
      if (state.backgroundChainLength < 2) state.backgroundChainLength = normalizeBackgroundChainLength(2);
      return true;
    }
    return false;
  }

  function setPendingGlueChainStart(chains, phase, edge) {
    const start = cloneBoundaryEdge(edge);
    if (!chains || !isUngluedBackgroundBoundaryEdge(start)) return false;
    const reversed = pendingGlueChainReversed(chains, phase);
    let result = buildBackgroundBoundaryChainResult(start, state.backgroundChainLength, reversed);
    // A previous seam can be longer than the new hole, or leave no room for its partner.
    if (phase === 'first' && state.backgroundChainLength > 1 &&
        (!result.chain.length || result.chain.length * 2 > countUngluedBackgroundBoundaryEdges())) {
      state.backgroundChainLength = 1;
      result = buildBackgroundBoundaryChainResult(start, 1, reversed);
    }
    const chain = result.chain;
    if (!chain.length) {
      startBackgroundGlueFlicker(result.attempt || [start]);
      if (phase === 'second') {
        if (!chains.secondStart || !chains.second.length) {
          chains.secondStart = start;
          chains.second = [];
        }
      } else if (!chains.firstStart || !chains.first.length) {
        chains.phase = 'first';
        chains.firstStart = start;
        chains.first = [];
        chains.secondStart = null;
        chains.second = [];
      }
      setBackgroundGlueWarning(result.warning || 'coincide happens');
      return false;
    }
    if (phase === 'second' && chainsOverlap(chain, chains.first)) {
      startBackgroundGlueFlicker(overlappingChainEdges(chain, chains.first));
      if (!chains.secondStart || !chains.second.length) {
        chains.secondStart = start;
        chains.second = [];
      }
      setBackgroundGlueWarning('coincide happens');
      return false;
    }
    if (phase === 'first') updateFirstGlueChainSpaceWarning(chain);
    else clearBackgroundGlueWarning();
    if (phase === 'second') {
      chains.secondStart = start;
      chains.second = chain;
      chains.secondReversed = reversed;
    } else {
      chains.phase = 'first';
      chains.firstStart = start;
      chains.first = chain;
      chains.firstReversed = reversed;
      chains.secondStart = null;
      chains.second = [];
    }
    return true;
  }

  function updateFirstGlueChainSpaceWarning(chain) {
    const totalBoundaryEdges = countUngluedBackgroundBoundaryEdges();
    if (Array.isArray(chain) && totalBoundaryEdges > 0 && chain.length > totalBoundaryEdges / 2) {
      setBackgroundGlueWarning('there is no space for making a second chain');
      return;
    }
    clearBackgroundGlueWarning();
  }

  function pendingGlueChainLengthDelta(chain, edge) {
    if (!Array.isArray(chain) || !chain.length || !edge) return 0;
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized) return 0;
    if (chain.length > 1 && sameBoundaryEdge(normalized, chain[chain.length - 1])) return -1;
    const tail = chain[chain.length - 1];
    const extension = activePendingGlueChainReversed()
      ? previousBackgroundBoundaryComponentEdge(tail)
      : nextBackgroundBoundaryComponentEdge(tail);
    if (sameBoundaryEdge(normalized, extension)) return 1;
    return 0;
  }

  function applyPendingGlueChainLengthDelta(delta) {
    const previousLength = normalizeBackgroundChainLength(state.backgroundChainLength);
    state.backgroundChainLength = normalizeBackgroundChainLength(previousLength + delta);
    rebuildPendingGlueChainsFromSettings();
    if (state.backgroundGlueWarning === 'coincide happens') {
      state.backgroundChainLength = previousLength;
      rebuildPendingGlueChainsFromSettings();
      setBackgroundGlueWarning('coincide happens');
    }
  }

  function pendingGlueChainReversed(chains, phase) {
    if (!chains) return !!state.backgroundChainReversed;
    if (phase === 'second') return !!chains.secondReversed;
    return !!chains.firstReversed;
  }

  function activePendingGlueChainReversed() {
    const chains = state.pendingGlueChains;
    const phase = chains && chains.phase === 'second' ? 'second' : 'first';
    return pendingGlueChainReversed(chains, phase);
  }

  function setActivePendingGlueChainReversed(reversed) {
    const chains = ensurePendingGlueChains();
    if (chains.phase === 'second') chains.secondReversed = !!reversed;
    else chains.firstReversed = !!reversed;
    state.backgroundChainReversed = !!reversed;
  }

  function pendingGlueStatusText() {
    if (!isBackgroundGlueAction()) return '';
    if (state.backgroundGlueWarning) return state.backgroundGlueWarning;
    const chains = state.pendingGlueChains;
    if (chains && ((chains.first || []).length || (chains.second || []).length)) {
      const firstCount = (chains.first || []).length;
      const secondCount = (chains.second || []).length;
      const expectedCount = normalizeBackgroundChainLength(state.backgroundChainLength);
      const firstShortText = firstCount < expectedCount ? ` (${firstCount}/${expectedCount} available)` : '';
      if (chains.phase === 'second') {
        const secondShortText = secondCount > 0 && secondCount < expectedCount ? ` (${secondCount}/${expectedCount} available)` : '';
        return `glue boundary: second chain ${secondCount}/${expectedCount} edge${expectedCount === 1 ? '' : 's'}${secondShortText}; choose start edge, then finish`;
      }
      return `glue boundary: first chain ${firstCount} edge${firstCount === 1 ? '' : 's'}${firstShortText}; choose start edge or adjust length`;
    }
    if (state.pendingGlueEdge) return 'glue boundary: choose the matching edge';
    return '';
  }

  function selectedBackgroundCuspStatusText(background = null) {
    if (!state.selectedBackgroundCusp) return '';
    const vertex = selectedBackgroundCusp(background);
    if (!vertex) return '';
    const angle = formatCuspAngle(vertex);
    const corners = (vertex.corners || []).map(formatCuspCorner).join(', ');
    const vertexCount = vertex.corners.length;
    const vertexText = `${vertexCount} identified vert${vertexCount === 1 ? 'ex' : 'ices'}`;
    if (isBackgroundConeCusp(vertex)) {
      return `${vertex.label || 'cusp'}: ${vertexText}, cone angle ${angle}; ${corners}`;
    }
    return `${vertex.label || 'vertex'}: ${vertexText}, not a cusp, total angle ${angle}; ${corners}`;
  }

  function selectedBackgroundCusp(background = null) {
    const key = state.selectedBackgroundCusp;
    if (!key) return null;
    if (!shouldShowBackgroundCusps()) {
      state.selectedBackgroundCusp = null;
      return null;
    }
    const vertices = computeDisplayedBackgroundCuspVertices();
    const vertex = vertices.find((entry) => entry.id === key) || null;
    if (!vertex) state.selectedBackgroundCusp = null;
    return vertex;
  }

  function normalizeBackgroundMetric(value) {
    const mode = String(value || '').toLowerCase();
    return mode === 'hyperbolic' ? mode : 'flat';
  }

  function hyperbolicMetricEligibility(background = analyzeBackgroundSpace()) {
    if (!HyperbolicMetric) return { supported: false, reason: 'The hyperbolic solver module is unavailable.' };
    if (!isGluedBoundaryMode()) return { supported: false, reason: 'Choose Glued boundary mode before uniformizing the background.' };
    if (!background || background.existing < 1) return { supported: false, reason: 'Add at least one tile.' };
    if (background.components !== 1) return { supported: false, reason: 'Hyperbolic mode requires one connected surface.' };
    if (background.orientable !== true) return { supported: false, reason: 'Hyperbolic mode currently supports orientable surfaces only.' };
    const chi = Number(background.eulerCharacteristic);
    if (!Number.isFinite(chi)) return { supported: false, reason: 'The gluing data does not define a valid surface.' };
    if (chi >= 0) {
      const type = String(background.surfaceType || '').toLowerCase();
      const familiar = ['sphere', 'disk', 'torus', 'annulus'].find((name) => type.includes(name));
      return { supported: false, reason: `${familiar ? familiar[0].toUpperCase() + familiar.slice(1) : 'This surface'} has χ ≥ 0, so it has no curvature −1 uniformizing metric of this type.` };
    }
    const usedEdges = new Set();
    for (const pair of cloneGluedEdges()) {
      const first = cloneBoundaryEdge(pair && pair.first);
      const second = cloneBoundaryEdge(pair && pair.second);
      const firstKey = boundaryEdgeKey(first);
      const secondKey = boundaryEdgeKey(second);
      if (!first || !second || !isValidBoundaryEdge(first) || !isValidBoundaryEdge(second) || !firstKey || !secondKey || usedEdges.has(firstKey) || usedEdges.has(secondKey)) {
        return { supported: false, reason: 'The glued-edge data is malformed or reuses a boundary edge.' };
      }
      usedEdges.add(firstKey);
      usedEdges.add(secondKey);
    }
    return { supported: true, reason: '' };
  }

  function hyperbolicMetricSurfaceSnapshot() {
    const lattice = getLattice();
    const tiles = [];
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      const links = new Array(lattice.sides).fill(null);
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const ordinary = backgroundBilliardNeighbor(index, dir);
        if (ordinary) {
          links[dir] = { index: ordinary.index, dir: ordinary.dir, sameDirection: false };
          continue;
        }
        const pair = gluedPairForBoundaryEdge({ index, dir });
        if (!pair) continue;
        const first = sameBoundaryEdge(pair.first, { index, dir });
        const partner = first ? pair.second : pair.first;
        if (partner && tileExists(partner.index)) {
          links[dir] = { index: partner.index, dir: partner.dir, sameDirection: !!pair.reversed, group: true };
        }
      }
      tiles.push({ index, links });
    }
    return { lattice: state.lattice, tiles };
  }

  function hyperbolicMetricTopologyKey() {
    return JSON.stringify(hyperbolicMetricSurfaceSnapshot());
  }

  function hyperbolicMetricCacheKey(topologyKey = hyperbolicMetricTopologyKey()) {
    return `${topologyKey}|${state.hyperbolicMetricMethod}|${state.hyperbolicMetricRefinement}`;
  }

  function cancelHyperbolicMetricWorker() {
    state.hyperbolicMetricRequestId += 1;
    if (state.hyperbolicMetricWorker && typeof state.hyperbolicMetricWorker.terminate === 'function') {
      state.hyperbolicMetricWorker.terminate();
    }
    state.hyperbolicMetricWorker = null;
  }

  function toggleBackgroundMetric() { setBackgroundMetric(state.backgroundMetric === 'flat' ? 'hyperbolic' : 'flat'); }

  function setBackgroundMetric(value) {
    const mode = normalizeBackgroundMetric(value);
    if (state.backgroundMetric === mode) return;
    stopBackgroundBilliard(false);
    cancelHyperbolicMetricWorker();
    state.backgroundMetric = mode;
    const ball = backgroundBilliardState();
    ball.trailPoints = ball.position ? [{ ...ball.position, colorMode: 'blue' }] : []; ball.hitPoints = [];
    if (mode === 'flat') { state.hyperbolicMetricStatus = 'idle'; state.hyperbolicMetricMessage = 'Flat metric selected.'; }
    else requestHyperbolicMetric(false);
    syncBackgroundBilliardControls(); refreshExport(); draw(analyze());
  }

  function requestHyperbolicMetric(force = false) {
    if (state.backgroundMetric === 'flat') return;
    stopBackgroundBilliard(false);
    const eligibility = hyperbolicMetricEligibility();
    if (!eligibility.supported) {
      cancelHyperbolicMetricWorker();
      state.backgroundMetric = 'flat';
      state.hyperbolicMetricStatus = 'error';
      state.hyperbolicMetricMessage = eligibility.reason;
      syncHyperbolicMetricControls();
      return;
    }
    const topologyKey = hyperbolicMetricTopologyKey();
    const cacheKey = hyperbolicMetricCacheKey(topologyKey);
    if (!force && hyperbolicMetricCache.has(cacheKey)) {
      state.hyperbolicMetricResult = hyperbolicMetricCache.get(cacheKey);
      state.hyperbolicMetricTopologyKey = topologyKey;
      state.hyperbolicMetricStatus = state.hyperbolicMetricResult.status;
      state.hyperbolicMetricMessage = state.hyperbolicMetricResult.warning || 'Hyperbolic metric ready.';
      stopBackgroundBilliard(false);
      syncHyperbolicMetricControls();
      draw(analyze());
      return;
    }
    cancelHyperbolicMetricWorker();
    const requestId = state.hyperbolicMetricRequestId;
    state.hyperbolicMetricResult = null;
    state.hyperbolicMetricTopologyKey = topologyKey;
    state.hyperbolicMetricStatus = 'computing';
    state.hyperbolicMetricMessage = 'Uniformizing the tiled surface…';
    syncHyperbolicMetricControls();
    const surface = hyperbolicMetricSurfaceSnapshot();
    const options = {
      method: state.hyperbolicMetricMethod,
      refinement: state.hyperbolicMetricRefinement,
      tolerance: 1e-6
    };
    const acceptResult = (result) => {
      if (requestId !== state.hyperbolicMetricRequestId || state.backgroundMetric === 'flat') return;
      if (hyperbolicMetricTopologyKey() !== topologyKey) return;
      if (!result || result.topologyKey && result.topologyKey !== topologyKey) return;
      result.topologyKey = topologyKey;
      state.hyperbolicMetricResult = result;
      state.hyperbolicMetricStatus = result.status;
      state.hyperbolicMetricMessage = result.warning || 'Hyperbolic metric ready.';
      hyperbolicMetricCache.set(cacheKey, result);
      state.hyperbolicMetricWorker = null;
      if (result.status === 'error') {
        state.backgroundMetric = 'flat';
        state.hyperbolicMetricMessage = 'Uniformization did not converge; motion is unavailable.';
      }
      stopBackgroundBilliard(false);
      syncHyperbolicMetricControls();
      refreshExport();
      draw(analyze());
    };
    const rejectResult = (message) => {
      if (requestId !== state.hyperbolicMetricRequestId) return;
      state.hyperbolicMetricWorker = null;
      state.hyperbolicMetricResult = null;
      state.hyperbolicMetricStatus = 'error';
      state.hyperbolicMetricMessage = `${message || 'Uniformization failed.'} Motion is unavailable.`;
      state.backgroundMetric = 'flat';
      stopBackgroundBilliard(false);
      syncHyperbolicMetricControls();
      refreshExport();
      draw(analyze());
    };
    if (typeof Worker !== 'undefined') {
      try {
        const worker = new Worker('js/mosaic_hyperbolic_metric_worker.js?v=20270101-motion-1');
        state.hyperbolicMetricWorker = worker;
        worker.addEventListener('message', (event) => {
          const message = event.data || {};
          if (message.requestId !== requestId) return;
          worker.terminate();
          if (message.type === 'result') acceptResult(message.result);
          else rejectResult(message.message);
        });
        worker.addEventListener('error', (event) => {
          worker.terminate();
          rejectResult(event && event.message);
        });
        worker.postMessage({ type: 'solve', requestId, topologyKey, surface, options });
        return;
      } catch (error) {
        state.hyperbolicMetricWorker = null;
      }
    }
    setTimeout(() => {
      try {
        const result = HyperbolicMetric.solve(surface, options);
        result.topologyKey = topologyKey;
        acceptResult(result);
      } catch (error) {
        rejectResult(error && error.message);
      }
    }, 0);
  }

  function syncHyperbolicMetricForReport(report) {
    if (state.backgroundMetric === 'flat') {
      syncHyperbolicMetricControls();
      return;
    }
    const background = report && report.background ? report.background : analyzeBackgroundSpace();
    const eligibility = hyperbolicMetricEligibility(background);
    if (!eligibility.supported) {
      cancelHyperbolicMetricWorker();
      state.backgroundMetric = 'flat';
      state.hyperbolicMetricResult = null;
      state.hyperbolicMetricStatus = 'error';
      state.hyperbolicMetricMessage = eligibility.reason;
      stopBackgroundBilliard(false);
      syncHyperbolicMetricControls();
      return;
    }
    const topologyKey = hyperbolicMetricTopologyKey();
    if (topologyKey !== state.hyperbolicMetricTopologyKey) {
      stopBackgroundBilliard(false);
      requestHyperbolicMetric(false);
      return;
    }
    syncHyperbolicMetricControls();
  }

  function syncHyperbolicMetricControls() {
    const metric = normalizeBackgroundMetric(state.backgroundMetric);
    const status = metric !== 'flat' ? state.hyperbolicMetricStatus : (state.hyperbolicMetricStatus === 'error' ? 'error' : 'flat');
    if (refs.backgroundMetricToggle) {
      refs.backgroundMetricToggle.value = metric;
      refs.backgroundMetricToggle.setAttribute('aria-busy', status === 'computing' ? 'true' : 'false');
      refs.backgroundMetricToggle.dataset.state = status;
      refs.backgroundMetricToggle.title = state.hyperbolicMetricMessage || 'Switch the geodesic background metric.';
    }
    if (refs.hyperbolicMetricSolver) refs.hyperbolicMetricSolver.value = state.hyperbolicMetricMethod;
    if (refs.hyperbolicMetricRefinement) refs.hyperbolicMetricRefinement.value = state.hyperbolicMetricRefinement;
    if (refs.hyperbolicMetricHeatmap) refs.hyperbolicMetricHeatmap.value = state.hyperbolicMetricHeatmap;
    if (refs.hyperbolicHeatmapLegend) refs.hyperbolicHeatmapLegend.hidden = state.hyperbolicMetricHeatmap === 'off' || !state.hyperbolicMetricResult;
    if (refs.hyperbolicHeatmapLegendLabel) {
      refs.hyperbolicHeatmapLegendLabel.textContent = state.hyperbolicMetricHeatmap === 'residual' ? '|residual| low → high' : 'scale low → high';
    }
    if (refs.hyperbolicMetricDebugReadout) {
      const result = state.hyperbolicMetricResult;
      refs.hyperbolicMetricDebugReadout.textContent = result
        ? `${state.hyperbolicMetricMessage}\nconvergence: max ${result.maxResidual.toExponential(3)}, rms ${result.rmsResidual.toExponential(3)}\niterations: ${result.iterations}, PCG: ${result.linearIterations || 0}, flips: ${result.flips || 0}, time: ${result.timingMs} ms\narea: ${result.area.toFixed(6)}, −2πχ: ${result.expectedArea.toFixed(6)}, error: ${result.gaussBonnetError.toExponential(3)}`
        : (state.hyperbolicMetricMessage || 'Flat metric selected.');
    }
  }

  function resetBackgroundBilliardState() {
    return {
      tileIndex: -1,
      position: null,
      direction: null,
      aimPoint: null,
      hitPoints: [],
      trailPoints: [],
      trailColorMode: 'blue',
      hitCusp: false,
      playing: false,
      frame: null,
      lastTime: 0,
      launch: null
    };
  }

  function backgroundBilliardState() {
    if (!state.backgroundBilliard || typeof state.backgroundBilliard !== 'object') {
      state.backgroundBilliard = resetBackgroundBilliardState();
    }
    return state.backgroundBilliard;
  }

  function backgroundBilliardLaunchFromPosition(tileIndex, position, direction = null) {
    const cell = geometry && geometry.cells ? geometry.cells[tileIndex] : null;
    if (!cell || !position || !(geometry.radius > 0)) return null;
    return {
      tileIndex,
      local: {
        x: (position.x - cell.x) / geometry.radius,
        y: (position.y - cell.y) / geometry.radius
      },
      direction: direction ? normalizeVector(direction.x, direction.y, 1, 0) : null
    };
  }

  function restartBackgroundBilliardFromLaunch(redraw = false) {
    const current = backgroundBilliardState();
    const launch = current.launch || backgroundBilliardLaunchFromPosition(current.tileIndex, current.position, current.direction);
    if (current.frame != null && typeof window !== 'undefined') window.cancelAnimationFrame(current.frame);
    if (!launch || !geometry || !geometry.cells || !tileExists(launch.tileIndex)) {
      state.backgroundBilliard = resetBackgroundBilliardState();
      syncBackgroundBilliardControls();
      if (redraw) draw(analyze());
      return;
    }
    const cell = geometry.cells[launch.tileIndex];
    if (!cell) return;
    const position = {
      x: cell.x + launch.local.x * geometry.radius,
      y: cell.y + launch.local.y * geometry.radius
    };
    const direction = launch.direction ? normalizeVector(launch.direction.x, launch.direction.y, 1, 0) : null;
    state.backgroundBilliard = {
      ...resetBackgroundBilliardState(),
      tileIndex: launch.tileIndex,
      position,
      direction,
      launch: {
        tileIndex: launch.tileIndex,
        local: { ...launch.local },
        direction: direction ? { ...direction } : null
      },
      aimPoint: direction ? {
        x: position.x + direction.x * normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength),
        y: position.y + direction.y * normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength)
      } : null,
      trailPoints: [{ tileIndex: launch.tileIndex, x: position.x, y: position.y, colorMode: 'blue' }]
    };
    syncBackgroundBilliardControls();
    if (redraw) { publishBall(true); draw(analyze()); }
  }

  function stopBackgroundBilliard(redraw = true) {
    const billiard = backgroundBilliardState();
    if (billiard.frame != null) {
      window.cancelAnimationFrame(billiard.frame);
      billiard.frame = null;
    }
    billiard.playing = false;
    billiard.lastTime = 0;
    syncBackgroundBilliardControls();
    syncBackgroundBilliardStatusLine();
    syncMainCanvasCursor();
    if (redraw) { publishBall(); draw(analyze()); }
  }

  function clearBackgroundBilliard(redraw = true) {
    const current = backgroundBilliardState();
    if (current.frame != null) window.cancelAnimationFrame(current.frame);
    state.backgroundBilliard = resetBackgroundBilliardState();
    syncBackgroundBilliardControls();
    syncMainCanvasCursor();
    if (redraw) { publishBall(); updateReport(false); }
  }

  function remapBackgroundBilliardAfterResize(oldGeometry) {
    if (spaceView.session) return; // resizeCanvas projects the session's local samples.
    const billiard = backgroundBilliardState();
    if (!oldGeometry || !geometry || !billiard.position || billiard.tileIndex < 0) return;
    const oldCell = oldGeometry.cells && oldGeometry.cells[billiard.tileIndex];
    const nextCell = geometry.cells && geometry.cells[billiard.tileIndex];
    if (!oldCell || !nextCell || !Number.isFinite(oldGeometry.radius) || oldGeometry.radius <= 0) {
      clearBackgroundBilliard(false);
      return;
    }
    const scale = geometry.radius / oldGeometry.radius;
    const oldPosition = billiard.position;
    billiard.position = {
      x: nextCell.x + ((billiard.position.x - oldCell.x) * scale),
      y: nextCell.y + ((billiard.position.y - oldCell.y) * scale)
    };
    if (billiard.aimPoint) {
      billiard.aimPoint = {
        x: nextCell.x + ((billiard.aimPoint.x - oldCell.x) * scale),
        y: nextCell.y + ((billiard.aimPoint.y - oldCell.y) * scale)
      };
    }
    billiard.hitPoints = [];
    billiard.trailPoints = oldPosition ? [{ ...billiard.position }] : [];
    trimBackgroundBilliardTrail();
  }

  function syncBackgroundBilliardControls() {
    const billiard = backgroundBilliardState();
    if (refs.backgroundBilliardPlay) {
      refs.backgroundBilliardPlay.textContent = billiard.playing && (!spaceView.session || spaceView.session.driver===stepBackgroundBilliardAnimation) ? 'Pause' : 'Play';
      refs.backgroundBilliardPlay.disabled = !billiard.direction || billiard.hitCusp;
    }
    if (refs.backgroundBilliardRestart) refs.backgroundBilliardRestart.disabled = !billiard.launch;
    if (refs.backgroundBilliardClear) refs.backgroundBilliardClear.disabled = !billiard.position;
    if (refs.billiardStatus) refs.billiardStatus.textContent = backgroundBilliardStatusText();
    if (refs.billiardTrail) refs.billiardTrail.value = state.backgroundBilliardTrailLength;
    if (refs.backgroundBilliardSpeed) {
      const speed = normalizeBackgroundBilliardSpeed(state.backgroundBilliardSpeed);
      refs.backgroundBilliardSpeed.value = speed.toFixed(2);
      if (refs.backgroundBilliardSpeedValue) refs.backgroundBilliardSpeedValue.textContent = speed.toFixed(2);
    }
    syncHyperbolicMetricControls();
  }

  function toggleBackgroundBilliardPlayback() {
    const {session,cover}=spaceView;
    if (cover && !session.cover.model) return;
    let billiard = backgroundBilliardState();
    if (billiard.playing && (!session || session.driver===stepBackgroundBilliardAnimation)) {
      stopBackgroundBilliard(true);
      return;
    }
    if (cover && !billiard.position) {
      const tile=session.cover.model.first.boardIndex;
      importBackgroundBilliardState({backgroundBilliard:{tile,local:{x:0,y:0},direction:{x:1,y:.373}}});
      publishBall(true);
      billiard=backgroundBilliardState();
    }
    if (cover && !billiard.direction) {
      billiard.direction=normalizeVector(1,.373,1,0);
      billiard.launch.direction=billiard.direction;
    }
    if ((!cover && billiard.hitCusp) || !billiard.position || !billiard.direction || billiard.tileIndex < 0 || !tileExists(billiard.tileIndex)) return;
    if (cover) billiard.hitCusp=false;
    if (!Array.isArray(billiard.trailPoints) || !billiard.trailPoints.length) {
      billiard.trailPoints = [{ tileIndex: billiard.tileIndex, x: billiard.position.x, y: billiard.position.y, colorMode: billiard.trailColorMode === 'purple' ? 'purple' : 'blue' }];
    }
    if (spaceView.session) spaceView.session.driver = stepBackgroundBilliardAnimation;
    billiard.playing = true;
    billiard.lastTime = 0;
    syncBackgroundBilliardControls();
    syncBackgroundBilliardStatusLine();
    syncMainCanvasCursor();
    scheduleBall();
  }

  function scheduleBall() {
    if (spaceView.session) {
      publishBall();
      if (spaceView.session.ball.playing) spaceView.session.schedule(stepBackgroundBilliardAnimation);
    } else if (backgroundBilliardState().playing) {
      backgroundBilliardState().frame = window.requestAnimationFrame(stepBackgroundBilliardAnimation);
    }
  }

  function stepBackgroundBilliardAnimation(timestamp) {
    if (spaceView.session && spaceView.session.driver !== stepBackgroundBilliardAnimation) return;
    const billiard = backgroundBilliardState();
    if (!billiard.playing) {
      billiard.frame = null;
      syncBackgroundBilliardControls();
      return;
    }
    if (!billiard.lastTime) billiard.lastTime = timestamp;
    const elapsed = clamp(timestamp - billiard.lastTime, 0, 48);
    billiard.lastTime = timestamp;
    if (elapsed && spaceView.cover) advanceCover(elapsed);
    else if (elapsed) {
      advanceBackgroundBilliard(normalizeBackgroundBilliardSpeed(state.backgroundBilliardSpeed) * elapsed);
    }
    syncBackgroundBilliardStatusLine();
    if (!spaceView.session) draw(analyze());
    scheduleBall();
    if (!billiard.playing) {
      syncBackgroundBilliardControls();
      syncBackgroundBilliardStatusLine();
    }
  }

  function handleBackgroundBilliardClick(clientX, clientY) {
    const point = clientPointToBoardPoint(clientX, clientY);
    const billiard = backgroundBilliardState();
    if (!billiard.position || billiard.playing || billiard.hitCusp || spaceView.session?.placing) {
      const hit = tileHitAtBoardPoint(point, 1);
      if (!hit || !tileExists(hit.index)) return false;
      Object.assign(point,hit.local);
      if (spaceView.session) spaceView.session.placing = false;
      stopBackgroundBilliard(false);
      state.backgroundBilliard = {
        ...resetBackgroundBilliardState(),
        tileIndex: hit.index,
        position: { x: point.x, y: point.y },
        trailPoints: [{ tileIndex: hit.index, x: point.x, y: point.y, colorMode: 'blue' }],
        trailColorMode: 'blue',
        aimPoint: null,
        launch: backgroundBilliardLaunchFromPosition(hit.index, point, null)
      };
      syncBackgroundBilliardControls();
      publishBall(true);
      updateReport(false);
      return true;
    }

    const dx = point.x - billiard.position.x;
    const dy = point.y - billiard.position.y;
    if (Math.hypot(dx, dy) < Math.max(4, geometry.radius * 0.12)) return false;
    billiard.direction = normalizeVector(dx, dy, 1, 0);
    billiard.aimPoint = { x: point.x, y: point.y };
    billiard.launch = backgroundBilliardLaunchFromPosition(billiard.tileIndex, billiard.position, billiard.direction);
    flatSample();
    syncBackgroundBilliardControls();
    publishBall();
    updateReport(false);
    return true;
  }

  function updateBackgroundBilliardAim(clientX, clientY, redraw = true) {
    const billiard = backgroundBilliardState();
    if (!isBackgroundBilliardAction() || billiard.playing || !billiard.position || billiard.direction) {
      if (billiard.aimPoint && (!isBackgroundBilliardAction() || billiard.playing)) {
        billiard.aimPoint = null;
        if (redraw) draw(analyze());
        return true;
      }
      return false;
    }
    const point = clientPointToBoardPoint(clientX, clientY);
    const next = { x: point.x, y: point.y };
    if (billiard.aimPoint && Math.hypot(billiard.aimPoint.x - next.x, billiard.aimPoint.y - next.y) < 0.5) return false;
    billiard.aimPoint = next;
    if (redraw) draw(analyze());
    return true;
  }

  function backgroundTileHitIndex(clientX, clientY) {
    const hit = tileHitAtBoardPoint(clientPointToBoardPoint(clientX, clientY), 1);
    return hit ? hit.index : -1;
  }

  function backgroundBilliardStatusText() {
    if (!isBackgroundBilliardAction()) return '';
    const billiard = backgroundBilliardState();
    if (spaceView.session && spaceView.session.action !== 'billiard' && !billiard.direction) return '';
    if (spaceView.session?.placing || !billiard.position) return 'Click a tile to place the ball.';
    if (billiard.hitCusp) return 'The ball hit a cusp. A straight line ends there.';
    if (!billiard.direction) return 'Click again to choose a direction.';
    return billiard.playing ? 'Playing.' : 'Ready.';
  }

  function syncBackgroundBilliardStatusLine() {
    if (!refs.statusLine) return;
    if (!isGluedBoundaryMode() || state.inputMode !== 'background') return;
    const statusText = pendingGlueStatusText() || backgroundBilliardStatusText();
    if (!statusText) return;
    refs.statusLine.textContent = statusText;
    refs.statusLine.classList.remove('mosaic-status-good', 'mosaic-status-bad');
  }

  function advanceBackgroundBilliard(distance) {
    if (
      state.backgroundMetric === 'hyperbolic'
      && state.hyperbolicMetricResult
      && ['ready', 'warning'].includes(state.hyperbolicMetricStatus)
    ) {
      advanceHyperbolicBackgroundBilliard(distance);
      return;
    }
    const billiard = backgroundBilliardState();
    if (billiard.hitCusp || !billiard.position || !billiard.direction || billiard.tileIndex < 0 || !Number.isFinite(distance) || distance <= 0) return;
    advanceFlatBilliard(billiard,distance);
    flatSample();
  }

  function advanceFlatBilliard(billiard,distance) {
    appendBackgroundBilliardTrailPoint(billiard.position);
    let remaining = distance;
    let guard = 0;
    while (remaining > 0.001 && guard < BACKGROUND_BILLIARD_MAX_COLLISIONS_PER_FRAME) {
      guard += 1;
      const hit = nextBackgroundBilliardEdgeHit(billiard);
      if (!hit) {
        billiard.position = {
          x: billiard.position.x + billiard.direction.x * remaining,
          y: billiard.position.y + billiard.direction.y * remaining
        };
        appendBackgroundBilliardTrailPoint(billiard.position);
        return;
      }
      if (hit.distance > remaining) {
        billiard.position = {
          x: billiard.position.x + billiard.direction.x * remaining,
          y: billiard.position.y + billiard.direction.y * remaining
        };
        appendBackgroundBilliardTrailPoint(billiard.position);
        return;
      }
      billiard.position = {
        x: hit.point.x,
        y: hit.point.y
      };
      appendBackgroundBilliardTrailPoint(billiard.position);
      if (hit.edgeT < 1e-7 || hit.edgeT > 1 - 1e-7) {
        const corners = orientedBoundaryEdgeCorners(hit.index, hit.dir);
        const vertex = hit.edgeT < 0.5 ? corners.start : corners.end;
        const cusp = computeDisplayedBackgroundCuspVertices().some(v => isBackgroundConeCusp(v) &&
          v.corners.some(c => c.index === hit.index && c.vertex === vertex));
        if (cusp) {
          billiard.hitCusp = true;
          stopBackgroundBilliard(false);
          return;
        }
      }
      flatSample();
      const transitioned = applyBackgroundBilliardBoundaryHit(billiard, hit);
      remaining -= Math.max(hit.distance, 0);
      if (!transitioned) {
        stopBackgroundBilliard(false);
        return;
      }
    }
    if (guard >= BACKGROUND_BILLIARD_MAX_COLLISIONS_PER_FRAME) {
      stopBackgroundBilliard(false);
    }
  }

  function hyperbolicMetricSample(tileIndex, position) {
    const result = state.hyperbolicMetricResult;
    const cell = geometry && geometry.cells ? geometry.cells[tileIndex] : null;
    if (!result || !cell || !(geometry.radius > 0) || !HyperbolicMetric) return null;
    return HyperbolicMetric.sample(result, tileIndex, {
      x: (position.x - cell.x) / geometry.radius,
      y: (position.y - cell.y) / geometry.radius
    });
  }

  function hyperbolicCoordinateSpeedNormalization(result) {
    if (!result || !Array.isArray(result.u) || !result.u.length) return 1;
    if (Number.isFinite(result.coordinateSpeedNormalization)) return result.coordinateSpeedNormalization;
    let weighted = 0;
    let mass = 0;
    result.mesh.vertices.forEach((vertex, index) => {
      const weight = Number(vertex.mass) || 0;
      weighted += weight * Math.exp(clamp(-result.u[index], -8, 8));
      mass += weight;
    });
    result.coordinateSpeedNormalization = weighted / Math.max(1e-9, mass);
    return result.coordinateSpeedNormalization;
  }

  function hyperbolicGeodesicDerivative(tileIndex, values) {
    const direction = normalizeVector(values.dx, values.dy, 1, 0);
    const sample = hyperbolicMetricSample(tileIndex, values);
    if (!sample) return { x: direction.x, y: direction.y, dx: 0, dy: 0 };
    const gx = sample.gradient.x / geometry.radius;
    const gy = sample.gradient.y / geometry.radius;
    const tangentPart = gx * direction.x + gy * direction.y;
    return {
      x: direction.x,
      y: direction.y,
      dx: gx - tangentPart * direction.x,
      dy: gy - tangentPart * direction.y
    };
  }

  function hyperbolicGeodesicRk4(tileIndex, position, direction, step) {
    const initial = { x: position.x, y: position.y, dx: direction.x, dy: direction.y };
    const k1 = hyperbolicGeodesicDerivative(tileIndex, initial);
    const stage = (base, a, factor) => ({
      x: base.x + a.x * step * factor,
      y: base.y + a.y * step * factor,
      dx: base.dx + a.dx * step * factor,
      dy: base.dy + a.dy * step * factor
    });
    const k2 = hyperbolicGeodesicDerivative(tileIndex, stage(initial, k1, 0.5));
    const k3 = hyperbolicGeodesicDerivative(tileIndex, stage(initial, k2, 0.5));
    const k4 = hyperbolicGeodesicDerivative(tileIndex, stage(initial, k3, 1));
    const nextDirection = normalizeVector(
      initial.dx + step * (k1.dx + 2 * k2.dx + 2 * k3.dx + k4.dx) / 6,
      initial.dy + step * (k1.dy + 2 * k2.dy + 2 * k3.dy + k4.dy) / 6,
      direction.x,
      direction.y
    );
    return {
      position: {
        x: initial.x + step * (k1.x + 2 * k2.x + 2 * k3.x + k4.x) / 6,
        y: initial.y + step * (k1.y + 2 * k2.y + 2 * k3.y + k4.y) / 6
      },
      direction: nextDirection
    };
  }

  function adaptiveHyperbolicGeodesicRk4(tileIndex, position, direction, requestedStep) {
    let step = requestedStep;
    const tolerance = Math.max(0.0005, geometry.radius * 2e-5);
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const full = hyperbolicGeodesicRk4(tileIndex, position, direction, step);
      const firstHalf = hyperbolicGeodesicRk4(tileIndex, position, direction, step * 0.5);
      const secondHalf = hyperbolicGeodesicRk4(tileIndex, firstHalf.position, firstHalf.direction, step * 0.5);
      const error = Math.hypot(full.position.x - secondHalf.position.x, full.position.y - secondHalf.position.y)
        + geometry.radius * Math.hypot(full.direction.x - secondHalf.direction.x, full.direction.y - secondHalf.direction.y);
      if (error <= tolerance || step <= geometry.radius * 1e-5) return { ...secondHalf, usedStep: step };
      step *= 0.5;
    }
    return { ...hyperbolicGeodesicRk4(tileIndex, position, direction, step), usedStep: step };
  }

  function nextHyperbolicMeshEdgeDistance(tileIndex, position, direction, triangleId) {
    const result = state.hyperbolicMetricResult;
    const triangle = result && result.mesh && result.mesh.triangles[triangleId];
    const cell = geometry && geometry.cells ? geometry.cells[tileIndex] : null;
    if (!triangle || !cell) return Infinity;
    let best = Infinity;
    for (let edge = 0; edge < 3; edge += 1) {
      const localA = triangle.local[edge];
      const localB = triangle.local[(edge + 1) % 3];
      const a = { x: cell.x + localA.x * geometry.radius, y: cell.y + localA.y * geometry.radius };
      const b = { x: cell.x + localB.x * geometry.radius, y: cell.y + localB.y * geometry.radius };
      const hit = raySegmentIntersection(position, direction, a, b);
      if (hit && hit.rayDistance > 0.0008) best = Math.min(best, hit.rayDistance);
    }
    return best;
  }

  function advanceHyperbolicBackgroundBilliard(distance) {
    const billiard = backgroundBilliardState();
    if (!billiard.position || !billiard.direction || !(distance > 0)) return;
    appendBackgroundBilliardTrailPoint(billiard.position);
    let remaining = distance;
    let guard = 0;
    const result = state.hyperbolicMetricResult;
    const meshStep = geometry.radius / Math.max(8, (result.mesh.refinement || 2) * 5);
    const globalSpeed = hyperbolicCoordinateSpeedNormalization(result);
    while (remaining > 0.0005 && guard < 256) {
      guard += 1;
      const sample = hyperbolicMetricSample(billiard.tileIndex, billiard.position);
      if (!sample) {
        stopBackgroundBilliard(false);
        return;
      }
      const coordinateScale = clamp(Math.exp(clamp(-sample.u, -8, 8)) / Math.max(1e-8, globalSpeed), 0.2, 5);
      const hit = nextBackgroundBilliardEdgeHit(billiard);
      const meshEdgeDistance = nextHyperbolicMeshEdgeDistance(billiard.tileIndex, billiard.position, billiard.direction, sample.triangleId);
      const coordinateStep = Math.min(meshStep, remaining * coordinateScale, meshEdgeDistance);
      if (hit && hit.distance <= coordinateStep * 1.02) {
        billiard.position = { x: hit.point.x, y: hit.point.y };
        appendBackgroundBilliardTrailPoint(billiard.position);
        remaining -= Math.max(hit.distance / coordinateScale, 0);
        if (!applyBackgroundBilliardBoundaryHit(billiard, hit)) {
          stopBackgroundBilliard(false);
          return;
        }
        continue;
      }
      const integrated = adaptiveHyperbolicGeodesicRk4(billiard.tileIndex, billiard.position, billiard.direction, coordinateStep);
      billiard.position = integrated.position;
      billiard.direction = integrated.direction;
      appendBackgroundBilliardTrailPoint(billiard.position);
      remaining -= integrated.usedStep / coordinateScale;
    }
    if (guard >= 256) stopBackgroundBilliard(false);
  }

  function nextBackgroundBilliardEdgeHit(billiard) {
    const cell = geometry && geometry.cells ? geometry.cells[billiard.tileIndex] : null;
    if (!cell || !billiard.position || !billiard.direction) return null;
    const lattice = getLattice();
    let best = null;
    for (let dir = 0; dir < lattice.sides; dir += 1) {
      // At a regular vertex the next outward edge can be at zero distance.
      const angle = lattice.angles[dir];
      if (billiard.direction.x * Math.cos(angle) + billiard.direction.y * Math.sin(angle) <= 1e-10) continue;
      const segment = edgeSegmentPoints(cell.x, cell.y, dir, geometry.radius);
      const rayHit = raySegmentIntersection(billiard.position, billiard.direction, segment.start, segment.end);
      if (!rayHit) continue;
      if (!best || rayHit.rayDistance < best.distance) {
        best = {
          index: billiard.tileIndex,
          dir,
          point: rayHit.point,
          edgeT: rayHit.segmentT,
          distance: rayHit.rayDistance,
          segment
        };
      }
    }
    return best;
  }

  function applyBackgroundBilliardBoundaryHit(billiard, hit) {
    const epsilon = state.backgroundMetric === 'flat' ? 0 : Math.max(0.02, geometry.radius * 0.0008);
    const next = backgroundBilliardNeighbor(hit.index, hit.dir);
    if (next) {
      billiard.tileIndex = next.index;
      billiard.position = {
        x: hit.point.x + billiard.direction.x * epsilon,
        y: hit.point.y + billiard.direction.y * epsilon
      };
      flatSample(hit.dir);
      return true;
    }

    const pair = gluedPairForBoundaryEdge({ index: hit.index, dir: hit.dir });
    if (pair) {
      const hitEdge = { index: hit.index, dir: hit.dir };
      const hitIsFirst = sameBoundaryEdge(hitEdge, pair.first);
      const partner = hitIsFirst ? pair.second : pair.first;
      if (!partner || !isValidBoundaryEdge(partner)) return false;
      const firstReverse = gluePairFirstArrowReversed(pair);
      const secondReverse = gluePairSecondArrowReversed(pair);
      const transfer = backgroundBilliardGluedTransfer(
        hit,
        partner,
        billiard.direction,
        hitIsFirst ? firstReverse : secondReverse,
        hitIsFirst ? secondReverse : firstReverse
      );
      if (!transfer) return false;
      billiard.tileIndex = partner.index;
      appendBackgroundBilliardTrailPoint(transfer.point, true);
      if (firstReverse === secondReverse) {
        billiard.lastReversedGroup = pair.group;
        billiard.trailColorMode = billiard.trailColorMode === 'purple' ? 'blue' : 'purple';
      }
      billiard.position = {
        x: transfer.point.x + transfer.direction.x * epsilon,
        y: transfer.point.y + transfer.direction.y * epsilon
      };
      billiard.direction = transfer.direction;
      flatSample(hit.dir);
      return true;
    }

    recordBackgroundBilliardHit(hit.point, 'boundary');
    billiard.direction = reflectVectorAcrossSegment(billiard.direction, hit.segment);
    billiard.position = {
      x: hit.point.x + billiard.direction.x * epsilon,
      y: hit.point.y + billiard.direction.y * epsilon
    };
    return true;
  }

  function backgroundBilliardNeighbor(index, dir) {
    if (!tileExists(index)) return null;
    const lattice = getLattice();
    const row = Math.floor(index / state.cols);
    const col = index % state.cols;
    const next = neighbor(row, col, dir, state.rows, state.cols, lattice, false);
    if (!next) return null;
    const nextIndex = indexOf(next.row, next.col, state.cols);
    if (!tileExists(nextIndex) || hasCutEdgeBetween(index, nextIndex)) return null;
    return { index: nextIndex, dir: lattice.opposite[dir] };
  }

  function backgroundBilliardGluedTransfer(hit, partner, direction, currentReverse, partnerReverse) {
    const partnerSegment = boundaryEdgeSegment(partner, 1);
    if (!partnerSegment) return null;
    const firstBasis = orientedEdgeBasis(hit.segment, currentReverse, hit.index);
    const secondBasis = orientedEdgeBasis(partnerSegment, partnerReverse, partner.index);
    const tangentComponent = (direction.x * firstBasis.tangent.x) + (direction.y * firstBasis.tangent.y);
    const inwardComponent = (direction.x * firstBasis.inward.x) + (direction.y * firstBasis.inward.y);
    const nextDirection = normalizeVector(
      (secondBasis.tangent.x * tangentComponent) - (secondBasis.inward.x * inwardComponent),
      (secondBasis.tangent.y * tangentComponent) - (secondBasis.inward.y * inwardComponent),
      secondBasis.inward.x,
      secondBasis.inward.y
    );
    const t = clamp(hit.edgeT, 0, 1);
    const sourceT = currentReverse ? 1 - t : t;
    const partnerT = partnerReverse ? 1 - sourceT : sourceT;
    return {
      point: {
        x: partnerSegment.start.x + (partnerSegment.end.x - partnerSegment.start.x) * partnerT,
        y: partnerSegment.start.y + (partnerSegment.end.y - partnerSegment.start.y) * partnerT
      },
      direction: nextDirection
    };
  }

  function orientedEdgeBasis(segment, reverse, index = -1) {
    const start = reverse ? segment.end : segment.start;
    const end = reverse ? segment.start : segment.end;
    const tangent = normalizeVector(end.x - start.x, end.y - start.y, 1, 0);
    const midpoint = {
      x: (segment.start.x + segment.end.x) / 2,
      y: (segment.start.y + segment.end.y) / 2
    };
    const cell = geometry && geometry.cells ? geometry.cells[index] : null;
    const inward = cell
      ? normalizeVector(cell.x - midpoint.x, cell.y - midpoint.y, -tangent.y, tangent.x)
      : normalizeVector(-tangent.y, tangent.x, 0, 1);
    return {
      tangent,
      inward
    };
  }

  function reflectVectorAcrossSegment(vector, segment) {
    const tangent = normalizeVector(segment.end.x - segment.start.x, segment.end.y - segment.start.y, 1, 0);
    const dot = (vector.x * tangent.x) + (vector.y * tangent.y);
    return normalizeVector(
      (2 * dot * tangent.x) - vector.x,
      (2 * dot * tangent.y) - vector.y,
      -vector.x,
      -vector.y
    );
  }

  function raySegmentIntersection(origin, direction, start, end) {
    const sx = end.x - start.x;
    const sy = end.y - start.y;
    const cross = (direction.x * sy) - (direction.y * sx);
    if (Math.abs(cross) < 0.000001) return null;
    const qx = start.x - origin.x;
    const qy = start.y - origin.y;
    const rayDistance = ((qx * sy) - (qy * sx)) / cross;
    const segmentT = ((qx * direction.y) - (qy * direction.x)) / cross;
    if (rayDistance < -1e-8 || segmentT < -0.000001 || segmentT > 1.000001) return null;
    return {
      rayDistance,
      segmentT: clamp(segmentT, 0, 1),
      point: {
        x: origin.x + direction.x * rayDistance,
        y: origin.y + direction.y * rayDistance
      }
    };
  }

  function appendBackgroundBilliardTrailPoint(point, breakBefore = false) {
    const billiard = backgroundBilliardState();
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) return;
    if (!Array.isArray(billiard.trailPoints)) billiard.trailPoints = [];
    const last = billiard.trailPoints[billiard.trailPoints.length - 1];
    if (!breakBefore && last && Math.hypot(last.x - point.x, last.y - point.y) < 0.25) return;
    billiard.trailPoints.push({
      tileIndex: billiard.tileIndex,
      x: point.x,
      y: point.y,
      breakBefore: !!breakBefore,
      colorMode: billiard.trailColorMode === 'purple' ? 'purple' : 'blue'
    });
    trimBackgroundBilliardTrail();
  }

  function trimBackgroundBilliardTrail() {
    const billiard = backgroundBilliardState();
    if (!Array.isArray(billiard.trailPoints) || billiard.trailPoints.length <= 1) return;
    const trailLength = normalizeBackgroundBilliardTrailLength(state.backgroundBilliardTrailLength);
    if (isInfiniteBackgroundBilliardTrailLength(trailLength)) return;
    let remaining = trailLength;
    if (remaining <= 0) {
      billiard.trailPoints = billiard.position
        ? [{ tileIndex: billiard.tileIndex, x: billiard.position.x, y: billiard.position.y, colorMode: billiard.trailColorMode === 'purple' ? 'purple' : 'blue' }]
        : [];
      return;
    }
    const kept = [{ ...billiard.trailPoints[billiard.trailPoints.length - 1] }];
    for (let index = billiard.trailPoints.length - 2; index >= 0; index -= 1) {
      const current = billiard.trailPoints[index];
      const next = kept[kept.length - 1];
      const segmentLength = next.breakBefore ? 0 : Math.hypot(next.x - current.x, next.y - current.y);
      if (segmentLength <= remaining) {
        kept.push({ ...current });
        remaining -= segmentLength;
        continue;
      }
      if (segmentLength > 0.001 && remaining > 0) {
        const ratio = remaining / segmentLength;
        kept.push({
          tileIndex: current.tileIndex,
          x: next.x + (current.x - next.x) * ratio,
          y: next.y + (current.y - next.y) * ratio,
          colorMode: next.colorMode || current.colorMode || 'blue'
        });
      }
      break;
    }
    billiard.trailPoints = kept.reverse();
    if (billiard.trailPoints.length) billiard.trailPoints[0].breakBefore = false;
  }

  function recordBackgroundBilliardHit(point, kind = 'boundary') {
    const billiard = backgroundBilliardState();
    if (!point) return;
    billiard.hitPoints.push({ tileIndex: billiard.tileIndex, x: point.x, y: point.y, kind });
    if (billiard.hitPoints.length > BACKGROUND_BILLIARD_MAX_HITS) {
      billiard.hitPoints.splice(0, billiard.hitPoints.length - BACKGROUND_BILLIARD_MAX_HITS);
    }
  }

  function formatCuspAngle(cusp) {
    const degrees = Number(cusp && cusp.angleDegrees);
    if (!Number.isFinite(degrees)) return '-';
    const rounded = Math.abs(degrees - Math.round(degrees)) < 1e-6
      ? Math.round(degrees)
      : Number(degrees.toFixed(2));
    const piText = formatPiMultiple(cusp.angleRadians);
    return piText ? `${rounded}deg (${piText})` : `${rounded}deg`;
  }

  function formatPiMultiple(radians) {
    const ratio = Number(radians) / Math.PI;
    if (!Number.isFinite(ratio)) return '';
    const denominator = 6;
    const numerator = Math.round(ratio * denominator);
    if (Math.abs(ratio - numerator / denominator) > 1e-6) return '';
    const divisor = gcd(Math.abs(numerator), denominator);
    const top = numerator / divisor;
    const bottom = denominator / divisor;
    if (top === 0) return '0';
    if (bottom === 1) return top === 1 ? 'pi' : `${top}pi`;
    return top === 1 ? `pi/${bottom}` : `${top}pi/${bottom}`;
  }

  function formatCuspCorner(corner) {
    if (!corner) return '';
    return `r${corner.row + 1}c${corner.col + 1}:v${corner.vertex + 1}`;
  }

  function showBackgroundGlueHint(message) {
    if (refs.statusLine && message) refs.statusLine.textContent = message;
  }

  function setBackgroundGlueWarning(message) {
    state.backgroundGlueWarning = message || '';
  }

  function clearBackgroundGlueWarning() {
    state.backgroundGlueWarning = '';
  }

  function startBackgroundGlueFlicker(edges) {
    const flickerEdges = (Array.isArray(edges) ? edges : [])
      .map(cloneBoundaryEdge)
      .filter(Boolean);
    if (!flickerEdges.length) return;
    if (state.backgroundGlueFlicker && state.backgroundGlueFlicker.frame != null) {
      window.cancelAnimationFrame(state.backgroundGlueFlicker.frame);
    }
    state.backgroundGlueFlicker = {
      edges: flickerEdges,
      start: performance.now(),
      duration: 2700,
      flashes: 3,
      frame: null
    };
    tickBackgroundGlueFlicker();
  }

  function tickBackgroundGlueFlicker() {
    const flicker = state.backgroundGlueFlicker;
    if (!flicker) return;
    const elapsed = performance.now() - flicker.start;
    if (elapsed >= flicker.duration) {
      state.backgroundGlueFlicker = null;
      draw(analyze());
      return;
    }
    draw(analyze());
    flicker.frame = window.requestAnimationFrame(tickBackgroundGlueFlicker);
  }

  function edgeInGlueChains(edge, chains = state.pendingGlueChains) {
    if (!chains) return false;
    return (chains.first || []).some((item) => sameBoundaryEdge(item, edge))
      || (chains.second || []).some((item) => sameBoundaryEdge(item, edge));
  }

  function chainsOverlap(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right) || !left.length || !right.length) return false;
    const keys = new Set(left.map(boundaryEdgeKey).filter(Boolean));
    return right.some((edge) => keys.has(boundaryEdgeKey(edge)));
  }

  function overlappingChainEdges(left, right) {
    if (!Array.isArray(left) || !Array.isArray(right)) return [];
    const rightKeys = new Set(right.map(boundaryEdgeKey).filter(Boolean));
    const leftKeys = new Set(left.map(boundaryEdgeKey).filter(Boolean));
    return left
      .filter((edge) => rightKeys.has(boundaryEdgeKey(edge)))
      .concat(right.filter((edge) => leftKeys.has(boundaryEdgeKey(edge))));
  }

  function commitPendingGlueChains(chains) {
    if (!chains || chains.first.length !== chains.second.length || chains.first.length === 0) return false;
    if (chains.first.length !== normalizeBackgroundChainLength(state.backgroundChainLength)) return false;
    clearBackgroundBilliard(false);
    const group = nextGlueGroup();
    const firstChain = commitReadyGlueChain(chains.first);
    const secondChain = commitReadyGlueChain(chains.second);
    if (firstChain.length !== secondChain.length || firstChain.length === 0) return false;
    const secondArrowOrder = secondChain.slice().reverse();
    const nextPairs = firstChain.map((first, index) => ({
      first: cloneBoundaryEdge(first),
      second: cloneBoundaryEdge(secondArrowOrder[index]),
      group,
      reversed: false,
      firstArrowReversed: false,
      secondArrowReversed: true
    })).filter((pair) => (
      pair.first
      && pair.second
      && !sameBoundaryEdge(pair.first, pair.second)
      && isUngluedBackgroundBoundaryEdge(pair.first)
      && isUngluedBackgroundBoundaryEdge(pair.second)
    ));
    if (nextPairs.length !== firstChain.length) {
      setBackgroundGlueWarning('coincide happens');
      startBackgroundGlueFlicker(firstChain.concat(secondChain));
      syncBackgroundModeControls();
      updateReport(false);
      return false;
    }

    nextPairs.forEach((pair) => {
      removeGluedEdgesForBoundaryEdge(pair.first);
      removeGluedEdgesForBoundaryEdge(pair.second);
    });
    state.gluedEdges.push(...nextPairs);
    clearPendingGlueEdge();
    pruneGluedEdges();
    state.backgroundHoverEdge = null;
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function commitReadyGlueChain(chain) {
    if (!Array.isArray(chain) || chain.length < 2) return Array.isArray(chain) ? chain.slice() : [];
    if (sameBoundaryEdge(chain[0], chain[chain.length - 1])) return chain.slice(0, -1);
    return chain.slice();
  }

  function isBackgroundBoundaryChainContinuation(left, right) {
    const normalizedLeft = cloneBoundaryEdge(left);
    const normalizedRight = cloneBoundaryEdge(right);
    if (!isUngluedBackgroundBoundaryEdge(normalizedLeft) || !isUngluedBackgroundBoundaryEdge(normalizedRight)) return false;
    return sameBoundaryEdge(nextBackgroundBoundaryComponentEdge(normalizedLeft), normalizedRight)
      || sameBoundaryEdge(previousBackgroundBoundaryComponentEdge(normalizedLeft), normalizedRight);
  }

  function buildBackgroundBoundaryChainResult(start, length = state.backgroundChainLength, reversed = state.backgroundChainReversed) {
    const first = cloneBoundaryEdge(start);
    if (!isUngluedBackgroundBoundaryEdge(first)) return { chain: [], warning: '', attempt: [] };
    const targetLength = normalizeBackgroundChainLength(length);
    const chain = [first];
    const seen = new Set([boundaryEdgeKey(first)]);
    let current = first;
    for (let index = 1; index < targetLength; index += 1) {
      const next = reversed
        ? previousBackgroundBoundaryComponentEdge(current)
        : nextBackgroundBoundaryComponentEdge(current);
      const nextKey = boundaryEdgeKey(next);
      if (!next || !nextKey) return { chain: [], warning: 'coincide happens', attempt: chain };
      if (seen.has(nextKey)) {
        return { chain: [], warning: 'coincide happens', attempt: chain.concat([next]) };
      }
      chain.push(next);
      seen.add(nextKey);
      current = next;
    }
    return { chain, warning: '', attempt: chain };
  }

  function buildBackgroundBoundaryChain(start, length = state.backgroundChainLength, reversed = state.backgroundChainReversed) {
    return buildBackgroundBoundaryChainResult(start, length, reversed).chain;
  }

  function rebuildPendingGlueChainsFromSettings() {
    const chains = state.pendingGlueChains;
    if (!chains) return;
    clearBackgroundGlueWarning();
    if (chains.firstStart) {
      const firstResult = buildBackgroundBoundaryChainResult(chains.firstStart, state.backgroundChainLength, pendingGlueChainReversed(chains, 'first'));
      chains.first = firstResult.chain;
      if (firstResult.warning) {
        setBackgroundGlueWarning(firstResult.warning);
        startBackgroundGlueFlicker(firstResult.attempt || [chains.firstStart]);
      }
    }
    if (chains.secondStart) {
      const secondResult = buildBackgroundBoundaryChainResult(chains.secondStart, state.backgroundChainLength, pendingGlueChainReversed(chains, 'second'));
      chains.second = secondResult.chain;
      if (secondResult.warning || chainsOverlap(chains.second, chains.first)) {
        setBackgroundGlueWarning(secondResult.warning || 'coincide happens');
        startBackgroundGlueFlicker(secondResult.warning
          ? secondResult.attempt || [chains.secondStart]
          : overlappingChainEdges(chains.second, chains.first));
        chains.second = [];
      }
    }
    if (!state.backgroundGlueWarning && chains.first.length) updateFirstGlueChainSpaceWarning(chains.first);
  }

  function editExistingTile(index, direction, action = state.editMode) {
    if (!tileExists(index)) return false;
    if (action === 'vertex') return direction > 0 && toggleVertexTileAtIndex(index);
    const tile = state.tiles[index];
    if (isTileEmpty(tile)) return false;
    let next;
    if (action === 'rotate') next = rotateTileValue(tile, direction);
    else if (action === 'randomize') next = reconnectTile(tile);
    else {
      next = normalizeTile(tile);
      if (action !== 'reorder' || next.length < 2) return false;
      if (direction > 0) next.push(next.shift());
      else if (isDualGraph()) next.reverse();
      else next.unshift(next.pop());
    }
    if (tilesEqual(tile, next)) return false;
    clearStandardDualGraphInput();
    state.tiles[index] = next;
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function reconnectTile(tile) {
    const pairs = normalizeTile(tile).map(normalizePair).sort(comparePairs);
    const dirs = maskToDirs(tileToMask(pairs));
    if (pairs.length < 2 || dirs.length !== 2 * pairs.length) return tile;
    // generateMatchings pairs the smallest remaining direction first.
    const choices = generateMatchings(dirs)
      .filter(matching => !tilesEqual(matching, pairs));
    return shuffleArray(choices[Math.floor(Math.random() * choices.length)]);
  }

  function placeTile(index, tile) {
    if (index < 0 || !tileExists(index) || isTileEmpty(tile)) return;
    if (tilesEqual(state.tiles[index], tile)) return;
    clearStandardDualGraphInput();
    state.tiles[index] = cloneTile(tile);
    delete state.vertexDecorations[index];
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
  }

  function deleteTile(index) {
    if (index < 0 || !tileExists(index) || isTileEmpty(state.tiles[index])) return;
    clearStandardDualGraphInput();
    state.tiles[index] = null;
    delete state.vertexDecorations[index];
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
  }

  function moveTile(fromIndex, toIndex) {
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return;
    if (!tileExists(fromIndex) || !tileExists(toIndex)) return;
    const tile = state.tiles[fromIndex];
    if (isTileEmpty(tile)) return;
    clearStandardDualGraphInput();
    const decoration = vertexDecorationValue(fromIndex);
    state.tiles[toIndex] = cloneTile(tile);
    state.tiles[fromIndex] = null;
    delete state.vertexDecorations[fromIndex];
    delete state.vertexDecorations[toIndex];
    if (decoration > 0 && isVertexTileValue(state.tiles[toIndex])) state.vertexDecorations[toIndex] = decoration;
    pruneHalfEdgeDecorations();
    state.edits += 1;
    updateReport(false);
  }

  function beginDrawGesture(event) {
    const point = clientPointToBoardPoint(event.clientX, event.clientY);
    const tileHit = tileHitTest(event.clientX, event.clientY, 1.02);

    if (!tileHit || !tileExists(tileHit.index)) {
      updateDrawPreviewFromPoint(event.clientX, event.clientY, false);
      return;
    }

    const tile = state.tiles[tileHit.index];
    const isVertex = isVertexTileValue(tile);

    // Determine entry point
    let entryDir = null;
    let vertexTouched = false;

    if (isVertex) {
      const anchor = dualGraphAnchorFromPoint(point, tileHit);
      if (anchor && anchor.type === 'edge') {
        entryDir = anchor.dir;
      } else {
        vertexTouched = true;
      }
    } else {
      const edgeHit = edgeHitTest(event.clientX, event.clientY, 0);
      if (edgeHit && edgeHit.index === tileHit.index) {
        entryDir = edgeHit.dir;
      } else if (!isDualGraph()) {
        // At the exact center there is no nearest edge. The first exit can replace this guess.
        entryDir = 0;
      } else {
        updateDrawPreviewFromPoint(event.clientX, event.clientY, false);
        return;
      }
    }

    pointerState = {
      id: event.pointerId,
      index: tileHit.index,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    refs.canvas.setPointerCapture(event.pointerId);

    drawState = {
      pointerId: event.pointerId,
      reverse: !isDualGraph() && event.button === 2,
      origin: isVertex || hasMatchingConnection(tileHit.index, entryDir) ? null : { index: tileHit.index },
      current: {
        index: tileHit.index,
        offset: copyOffsetRecord(tileHit.offset),
        entryDir: entryDir,
        isVertexTile: isVertex,
        vertexTouched: vertexTouched,
        originalTile: cloneTile(tile),
        removedEntryPair: null,
        removedEntryIndex: -1
      },
      history: [],
      eraseMode: 'detecting',
      completed: false
    };

    if (!isVertex && entryDir != null) {
      const removed = removePairAtEdge(tile || [], entryDir);
      // A knot press may be a click. Keep both strands intact until the pointer moves.
      if (isDualGraph()) state.tiles[tileHit.index] = removed.tile;
      else drawState.pendingTile = removed.tile;
      drawState.current.removedEntryPair = removed.pair;
      drawState.current.removedEntryIndex = removed.pairIndex;
    }

    state.hoverIndex = tileHit.index;
    updateUnifiedDrawPreview(event.clientX, event.clientY, false);
    draw(analyze());
  }

  function updateDrawGesture(event) {
    if (!drawState || drawState.reverse) return;
    if (drawState.pendingTile) {
      state.tiles[drawState.current.index] = drawState.pendingTile;
      drawState.pendingTile = null;
    }

    updateUnifiedDrawPreview(event.clientX, event.clientY);

    if (!drawState.current) {
      const tileHit = tileHitTest(event.clientX, event.clientY, 1.02);
      if (!tileHit || !tileExists(tileHit.index)) return;

      const tile = state.tiles[tileHit.index];
      const isVertex = isVertexTileValue(tile);
      const point = clientPointToBoardPoint(event.clientX, event.clientY);

      let entryDir = null;
      let vertexTouched = false;

      if (isVertex) {
        const anchor = dualGraphAnchorFromPoint(point, tileHit);
        if (anchor && anchor.type === 'edge') {
          entryDir = anchor.dir;
        } else {
          vertexTouched = true;
        }
      } else {
        const edgeHit = edgeHitTest(event.clientX, event.clientY, 0);
        if (edgeHit && edgeHit.index === tileHit.index) {
          entryDir = edgeHit.dir;
        } else {
          return;
        }
      }

      drawState.current = {
        index: tileHit.index,
        offset: copyOffsetRecord(tileHit.offset),
        entryDir: entryDir,
        isVertexTile: isVertex,
        vertexTouched: vertexTouched,
        originalTile: cloneTile(tile),
        removedEntryPair: null,
        removedEntryIndex: -1
      };

      if (!isVertex && entryDir != null) {
        const removed = removePairAtEdge(tile || [], entryDir);
        clearStandardDualGraphInput();
        state.tiles[tileHit.index] = removed.tile;
        drawState.current.removedEntryPair = removed.pair;
        drawState.current.removedEntryIndex = removed.pairIndex;
      }

      state.hoverIndex = tileHit.index;
      updateUnifiedDrawPreview(event.clientX, event.clientY);
      draw(analyze());
      return;
    }

    const point = clientPointToBoardPoint(event.clientX, event.clientY);
    const currentHit = tileHitTest(event.clientX, event.clientY, 1.02);

    if (currentHit && currentHit.index === drawState.current.index) {
      if (drawState.current.isVertexTile) {
        const centerDist = dualGraphCenterDistanceFromPoint(point, drawState.current);
        if (centerDist != null && centerDist <= geometry.radius * 0.32) {
          if (!drawState.current.vertexTouched) {
            // First time touching the vertex - commit the entry spoke
            drawState.current.vertexTouched = true;
            if (drawState.current.entryDir != null) {
              commitDualGraphSpoke(drawState.current.index, drawState.current.entryDir);
              drawState.completed = true;
              updateReport(false);
            }
            // Now we're drawing from the center
            drawState.current.entryDir = null;
          }
        }
      }
      return;
    }

    const exitDir = detectExitDirection(event.clientX, event.clientY, drawState.current);
    if (exitDir == null) return;

    // Leaving through the guessed entry restores the tile without recording a segment.
    const firstExit = !drawState.history.length && drawState.origin?.index === drawState.current.index;
    if (firstExit) drawState.origin.exitDir = exitDir;
    if (exitDir === drawState.current.entryDir && !drawState.current.vertexTouched) {
      if (drawState.history.length) undoLastDrawSegment();
      else {
        const next = firstExit && nextDrawEntry(drawState.current, exitDir);
        restorePendingDrawTile();
        if (next) return startDrawingAtTile(next, event.clientX, event.clientY);
      }
      updateUnifiedDrawPreview(event.clientX, event.clientY);
      return;
    }

    const finished = drawState.current;
    commitCurrentTile(exitDir);
    drawState.current = null;
    updateReport(false);

    const next = nextDrawEntry(finished, exitDir);
    if (next) {
      startDrawingAtTile(next, event.clientX, event.clientY);
    }
  }

  function firstDrawEntry(clientX, clientY) {
    return edgeHitTest(clientX, clientY, 0);
  }

  function detectExitDirection(clientX, clientY, tileState) {
    if (tileState.isVertexTile) {
      const point = clientPointToBoardPoint(clientX, clientY);
      const endpoint = dualGraphEndpointFromPoint(point, {
        index: tileState.index,
        offset: tileState.offset,
        anchor: tileState.entryDir != null ? 'edge' : 'center',
        entryDir: tileState.entryDir
      });
      return endpoint && endpoint.type === 'edge' ? endpoint.dir : null;
    } else {
      return drawExitDirection(clientX, clientY, tileState);
    }
  }

  function commitCurrentTile(exitDir) {
    if (!drawState || !drawState.current) return;

    const current = drawState.current;

    if (current.isVertexTile) {
      // If vertex was touched, entry spoke was already toggled when touching vertex
      // So we only need to toggle the exit spoke
      if (current.vertexTouched) {
        if (exitDir != null) {
          commitDualGraphSpoke(current.index, exitDir);
        }
      } else {
        // Vertex not touched - toggle both entry and exit spokes
        if (current.entryDir != null) {
          commitDualGraphSpoke(current.index, current.entryDir);
        }
        if (exitDir != null && exitDir !== current.entryDir) {
          commitDualGraphSpoke(current.index, exitDir);
        }
      }
    } else {
      if (current.entryDir != null && exitDir != null) {
        const eraseModeBefore = drawState.eraseMode;
        const erasesExisting = eraseModeBefore === 'detecting'
          && pairHasEndpoints(current.removedEntryPair, current.entryDir, exitDir);

        if (erasesExisting) {
          clearStandardDualGraphInput();
          state.tiles[current.index] = cloneTile(state.tiles[current.index] || []);
        } else {
          clearStandardDualGraphInput();
          drawState.eraseMode = 'drawing';
          const removed = removePairAtEdge(state.tiles[current.index] || [], exitDir);
          const next = removed.tile;
          next.push([current.entryDir, exitDir]);
          state.tiles[current.index] = cloneTile(next);
        }

        state.edits += 1;

        drawState.history.push({
          tileState: cloneDrawTileState(current),
          exitDir,
          eraseModeBefore,
          eraseModeAfter: drawState.eraseMode
        });
      }
    }

    drawState.completed = true;
  }

  function startDrawingAtTile(entry, clientX, clientY) {
    const tile = state.tiles[entry.index];
    const isVertex = isVertexTileValue(tile);

    drawState.current = {
      index: entry.index,
      offset: copyOffsetRecord(entry.offset),
      entryDir: entry.dir,
      isVertexTile: isVertex,
      vertexTouched: false,
      originalTile: cloneTile(tile),
      removedEntryPair: null,
      removedEntryIndex: -1
    };

    if (!isVertex && entry.dir != null) {
      const removed = removePairAtEdge(tile || [], entry.dir);
      state.tiles[entry.index] = removed.tile;
      drawState.current.removedEntryPair = removed.pair;
      drawState.current.removedEntryIndex = removed.pairIndex;
    }

    state.hoverIndex = entry.index;
    updateUnifiedDrawPreview(clientX, clientY);
    draw(analyze());
  }

  function updateUnifiedDrawPreview(clientX, clientY, redraw = true) {
    if (!drawState || !drawState.current) {
      updateDrawPreviewFromPoint(clientX, clientY, redraw);
      return;
    }

    const current = drawState.current;
    const point = clientPointToBoardPoint(clientX, clientY);

    if (current.isVertexTile) {
      const endpoint = dualGraphEndpointFromPoint(point, {
        index: current.index,
        offset: current.offset,
        anchor: current.entryDir != null ? 'edge' : 'center',
        entryDir: current.entryDir
      });

      const dir = current.entryDir != null
        ? current.entryDir
        : (endpoint && endpoint.type === 'edge'
          ? endpoint.dir
          : nearestDirectionForTilePoint(point, current));

      setDrawPreviewHit({
        index: current.index,
        dir: dir == null || dir < 0 ? 0 : dir,
        offset: copyOffsetRecord(current.offset),
        point,
        graphAnchor: current.entryDir != null ? 'edge' : 'center',
        graphVertex: !!endpoint && endpoint.type === 'center'
      }, redraw);
    } else {
      setDrawPreviewHit({
        index: current.index,
        dir: current.entryDir,
        offset: copyOffsetRecord(current.offset),
        point
      }, redraw);
    }
  }

  function cloneDrawTileState(tileState) {
    return {
      index: tileState.index,
      offset: copyOffsetRecord(tileState.offset),
      entryDir: tileState.entryDir,
      isVertexTile: tileState.isVertexTile,
      vertexTouched: tileState.vertexTouched,
      originalTile: cloneTile(tileState.originalTile),
      removedEntryPair: tileState.removedEntryPair ? tileState.removedEntryPair.slice() : null,
      removedEntryIndex: tileState.removedEntryIndex
    };
  }

  function beginDualGraphDrawGesture(event) {
    // Unified system: just call beginDrawGesture
    beginDrawGesture(event);
  }

  function updateDualGraphDrawGesture(event) {
    // Unified system: just call updateDrawGesture
    updateDrawGesture(event);
  }

  function updateDualGraphDrawPreview(clientX, clientY, redraw = true) {
    // Unified system: just call updateUnifiedDrawPreview
    updateUnifiedDrawPreview(clientX, clientY, redraw);
  }

  function nearestDirectionForTilePoint(point, tileState) {
    const cell = geometry.cells[tileState.index];
    if (!cell) return null;
    const local = {
      x: point.x - tileState.offset.x,
      y: point.y - tileState.offset.y
    };
    return nearestDirectionFromVector(local.x - cell.x, local.y - cell.y);
  }

  function dualGraphAnchorFromPoint(point, tileState) {
    const centerDistance = dualGraphCenterDistanceFromPoint(point, tileState);
    if (centerDistance == null) return null;
    if (centerDistance <= geometry.radius * 0.34) return { type: 'center' };

    const dir = nearestDirectionForTilePoint(point, tileState);
    if (dir == null || dir < 0) return { type: 'center' };
    return { type: 'edge', dir };
  }

  function dualGraphEndpointFromPoint(point, tileState) {
    const gestureDir = tileState.entryDir ?? nearestDirectionForTilePoint(point, tileState);
    const projection = gestureDir == null || gestureDir < 0
      ? null
      : dualGraphSpokeProjectionFromPoint(point, tileState, gestureDir);
    if (projection && projection.distance <= geometry.radius * 0.34) {
      if (tileState.anchor === 'edge' && projection.t >= 0.78) {
        return { type: 'center', dir: gestureDir };
      }
      if (tileState.anchor === 'center' && projection.t <= 0.22) {
        return { type: 'edge', dir: gestureDir };
      }
    }

    const centerDistance = dualGraphCenterDistanceFromPoint(point, tileState);
    if (centerDistance == null) return null;
    if (centerDistance <= geometry.radius * 0.32) return { type: 'center' };

    const dir = drawExitDirectionFromPoint(point, tileState);
    if (dir == null) return null;
    return { type: 'edge', dir };
  }

  function dualGraphCenterDistanceFromPoint(point, tileState) {
    const cell = geometry.cells[tileState.index];
    if (!cell) return null;
    return Math.hypot(
      point.x - tileState.offset.x - cell.x,
      point.y - tileState.offset.y - cell.y
    );
  }

  function commitDualGraphSpoke(index, dir) {
    const changed = setVertexTileSpoke(index, dir, !vertexTileHasSpoke(index, dir));
    if (changed) {
      clearStandardDualGraphInput();
      state.edits += 1;
    }
  }

  function dualGraphSpokeProjectionFromPoint(point, tileState, dir) {
    const cell = geometry.cells[tileState.index];
    if (!cell) return null;
    const center = {
      x: cell.x + tileState.offset.x,
      y: cell.y + tileState.offset.y
    };
    const edge = edgePoint(center.x, center.y, dir, edgeConnectionDistance(geometry.radius));
    const vx = center.x - edge.x;
    const vy = center.y - edge.y;
    const lengthSq = (vx * vx) + (vy * vy);
    if (lengthSq < 0.001) return null;
    const rawT = (((point.x - edge.x) * vx) + ((point.y - edge.y) * vy)) / lengthSq;
    const t = Math.max(0, Math.min(1, rawT));
    const projected = {
      x: edge.x + (vx * t),
      y: edge.y + (vy * t)
    };
    return {
      center,
      edge,
      point: projected,
      rawT,
      t,
      distance: Math.hypot(point.x - projected.x, point.y - projected.y)
    };
  }

  function continueFromVertexEdge(tileState, dir, clientX, clientY) {
    // Obsolete: unified system handles transitions automatically
    return false;
  }

  function shouldDrawDualGraphVertex(clientX, clientY) {
    if (!isDualGraph()) return false;
    const hit = tileHitTest(clientX, clientY, 1.02);
    if (!hit || !tileExists(hit.index)) return false;
    return state.drawAction === 'edge' && isVertexTileValue(state.tiles[hit.index]);
  }

  function toggleVertexTileAtIndex(index) {
    if (!isDualGraph() || index < 0 || index >= state.tiles.length || !tileExists(index)) return false;
    const tile = state.tiles[index];
      if (isVertexTileValue(tile)) {
        clearStandardDualGraphInput();
        state.tiles[index] = null;
        delete state.vertexDecorations[index];
        pruneHalfEdgeDecorations();
      } else if (isTileEmpty(tile)) {
        // Creating a vertex on an empty tile - auto-connect to open ends
        clearStandardDualGraphInput();
        const openEnds = findOpenEndsPointingToTile(index);
        state.tiles[index] = vertexTileFromDirs(openEnds);
        delete state.vertexDecorations[index];
        pruneHalfEdgeDecorations();
      } else {
        clearStandardDualGraphInput();
        state.tiles[index] = vertexTileFromDirs(maskToDirs(tileToMask(tile)));
        delete state.vertexDecorations[index];
        pruneHalfEdgeDecorations();
      }
    state.edits += 1;
    updateReport(false);
    return true;
  }

  function findOpenEndsPointingToTile(targetIndex) {
    const lattice = getLattice();
    const cell = geometry.cells[targetIndex];
    if (!cell || !tileExists(targetIndex)) return [];

    const openDirs = [];

    // Check each direction from the target tile
    for (let dir = 0; dir < lattice.sides; dir++) {
      // Find the neighbor in this direction
      const neighborInfo = connectedNeighbor(cell.row, cell.col, dir, lattice);
      if (!neighborInfo) continue;

      const neighborIndex = indexOf(neighborInfo.row, neighborInfo.col, state.cols);
      const neighborTile = state.tiles[neighborIndex];

      // Check if neighbor has an open end pointing back to us
      const oppositeDir = lattice.opposite[dir];

      if (isVertexTileValue(neighborTile)) {
        // Neighbor is a vertex tile - check if it has a spoke pointing to us
        if (vertexTileHasSpoke(neighborIndex, oppositeDir)) {
          openDirs.push(dir);
        }
      } else if (!isTileEmpty(neighborTile)) {
        // Neighbor is an arc tile - check if it has an open end pointing to us
        const arcs = normalizeTile(neighborTile);
        const hasOpenEnd = arcs.some(pair => pair[0] === oppositeDir || pair[1] === oppositeDir);
        if (hasOpenEnd) {
          openDirs.push(dir);
        }
      }
    }

    return openDirs;
  }

  function startDrawTile(edge, redraw = true) {
    // Obsolete: replaced by startDrawingAtTile in unified system
    return;
  }

  function commitDrawTile(tileState, exitDir) {
    // Obsolete: replaced by commitCurrentTile in unified system
    return;
  }

  function undoLastDrawSegment() {
    if (!drawState || !drawState.history.length) return false;
    if (drawState.current) restoreDrawTile(drawState.current);

    const segment = drawState.history.pop();
    restoreDrawTile(segment.tileState);
    state.edits = Math.max(0, state.edits - 1);
    drawState.eraseMode = segment.eraseModeBefore || 'drawing';
    updateReport(false);

    // Restore the previous tile state
    drawState.current = cloneDrawTileState(segment.tileState);
    state.hoverIndex = segment.tileState.index;

    return true;
  }

  function restorePendingDrawTile() {
    if (!drawState || !drawState.current) return false;
    restoreDrawTile(drawState.current);
    drawState.current = null;
    clearDrawPreviewHit(false);
    updateReport(false);
    return true;
  }

  function handleDrawClick(event) {
    if (drawState && drawState.current && drawState.current.isVertexTile && pointerState && !pointerState.moved) {
      const point = clientPointToBoardPoint(event.clientX, event.clientY);
      const endpoint = dualGraphEndpointFromPoint(point, {
        index: drawState.current.index,
        offset: drawState.current.offset,
        anchor: drawState.current.entryDir != null ? 'edge' : 'center',
        entryDir: drawState.current.entryDir
      });
      if (!endpoint) return false;

      const anchor = drawState.current.entryDir != null ? 'edge' : 'center';

      if (anchor === 'center' && endpoint.type === 'edge') {
        commitDualGraphSpoke(drawState.current.index, endpoint.dir);
        drawState.completed = true;
        updateReport(false);
        return true;
      }

      if (anchor === 'edge' && endpoint.type === 'center') {
        commitDualGraphSpoke(drawState.current.index, drawState.current.entryDir);
        drawState.completed = true;
        updateReport(false);
        return true;
      }

      return false;
    }
    return false;
  }

  function beginDrawTileActionGesture(event) {
    const hit = hitTest(event.clientX, event.clientY);
    pointerState = {
      id: event.pointerId,
      index: hit,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    clearDrawPreviewHit(false);
    if (hit !== state.hoverIndex) {
      state.hoverIndex = hit;
      draw(analyze());
    }
    refs.canvas.setPointerCapture(event.pointerId);
  }

  function updateDrawTileActionGesture(event) {
    if (!pointerState || event.pointerId !== pointerState.id) return;
    const dx = event.clientX - pointerState.x;
    const dy = event.clientY - pointerState.y;
    if (Math.hypot(dx, dy) > 10) pointerState.moved = true;

    const hit = hitTest(event.clientX, event.clientY);
    if (hit !== state.hoverIndex) {
      state.hoverIndex = hit;
      draw(analyze());
    }
  }

  function handleDrawTileActionClick(event) {
    if (!pointerState || pointerState.moved || longPressFired) return false;
    const hit = hitTest(event.clientX, event.clientY);
    if (hit < 0 || hit !== pointerState.index) return false;
    return editExistingTile(hit, 1, state.drawAction);
  }

  function finishDrawGesture(event = null) {
    if (!drawState) return;
    const { origin, current, eraseMode, completed, reverse } = drawState;
    const click = !isDualGraph() && !completed && pointerState && !pointerState.moved && event
      && Math.hypot(event.clientX - pointerState.x, event.clientY - pointerState.y) <= 10;
    if (origin?.exitDir != null && current?.index === origin.index && eraseMode === 'drawing'
        && !current.isVertexTile && current.entryDir !== origin.exitDir
        && event && tileHitTest(event.clientX, event.clientY, 1.02)?.index === origin.index) {
      commitCurrentTile(origin.exitDir);
    } else if (current && !current.vertexTouched) {
      restoreDrawTile(current);
    }
    drawState = null;
    if (event && isOverCanvas(event.clientX, event.clientY)) {
      updateDrawPreviewFromPoint(event.clientX, event.clientY, false);
    } else {
      clearDrawPreviewHit(false);
    }
    if (click && editExistingTile(pointerState.index, reverse ? -1 : 1, state.drawAction)) return;
    updateReport(false);
  }

  function cancelDrawGesture(redraw = true) {
    if (!drawState) return;
    if (drawState.current) restoreDrawTile(drawState.current);
    drawState = null;
    clearDrawPreviewHit(false);
    if (redraw) updateReport(false);
  }

  function restoreDrawTile(tileState) {
    state.tiles[tileState.index] = tileState.originalTile == null ? null : cloneTile(tileState.originalTile);
  }

  function removePairAtEdge(tile, dir) {
    const next = cloneTile(tile) || [];
    const pairIndex = next.findIndex((pair) => pair[0] === dir || pair[1] === dir);
    const pair = pairIndex >= 0 ? next[pairIndex].slice() : null;
    if (pairIndex >= 0) next.splice(pairIndex, 1);
    return { tile: next, pairIndex, pair };
  }

  function pairHasEndpoints(pair, first, second) {
    return Array.isArray(pair)
      && ((pair[0] === first && pair[1] === second) || (pair[0] === second && pair[1] === first));
  }

  function beginPickGesture(event) {
    pointerState = {
      id: event.pointerId,
      index: -1,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    refs.canvas.setPointerCapture(event.pointerId);
  }

  function updatePickGesture(event) {
    if (!pointerState || event.pointerId !== pointerState.id) return;
    const dx = event.clientX - pointerState.x;
    const dy = event.clientY - pointerState.y;
    if (Math.hypot(dx, dy) > 8) pointerState.moved = true;
  }

  function finishPickGesture(event) {
    if (!pointerState || event.pointerId !== pointerState.id) return;
    if (!pointerState.moved && isOverCanvas(event.clientX, event.clientY)) {
      pickComponentAtPoint(event.clientX, event.clientY);
    }
  }

  function pickComponentAtPoint(clientX, clientY) {
    const hit = edgeHitTest(clientX, clientY, DRAW_START_EDGE_RATIO);
    const report = analyze();
    const component = hit ? componentAtEdgeHit(hit, report) : null;
    state.pickedComponent = component;
    state.pickedAnchor = hit ? pickHoverHitFromEdgeHit(hit, component) : null;
    state.pickHoverHit = hit ? pickHoverHitFromEdgeHit(hit, component) : null;
    if (hit && state.displayPickInputLocked) {
      finishDisplayPickCapture(true);
      return;
    }
    updateReport(false);
  }

  function componentAtEdgeHit(hit, report) {
    const connection = connectedArcAtEdgeHit(hit, report);
    return connection ? connection.component : null;
  }

  function connectedArcAtEdgeHit(hit, report) {
    if (isDualGraph()) return connectedDualGraphAtEdgeHit(hit, report);
    if (!hit || !report || !report.arcComponents) return null;
    const direct = connectedArcAtTileEdge(hit.index, hit.dir, hit.offset, report);
    if (direct) return direct;

    const neighborHit = matchingNeighborEdgeHit(hit);
    if (!neighborHit) return null;
    return connectedArcAtTileEdge(neighborHit.index, neighborHit.dir, neighborHit.offset, report);
  }

  function connectedArcAtTileEdge(index, dir, offset, report) {
    const tile = normalizeTile(state.tiles[index]);
    const pairIndex = tile.findIndex((pair) => pair[0] === dir || pair[1] === dir);
    if (pairIndex < 0) return null;
    const component = report.arcComponents[index]
      ? report.arcComponents[index][pairIndex]
      : null;
    if (!Number.isInteger(component) || component < 0) return null;
    return {
      index,
      dir,
      pairIndex,
      component,
      offset: copyOffsetRecord(offset)
    };
  }

  function connectedDualGraphAtEdgeHit(hit, report) {
    if (!hit || !report) return null;
    const directArc = connectedArcAtTileEdge(hit.index, hit.dir, hit.offset, report);
    if (directArc) return directArc;
    const directSpoke = connectedGraphSpokeAtTileEdge(hit.index, hit.dir, hit.offset, report);
    if (directSpoke) return directSpoke;

    const neighborHit = matchingNeighborEdgeHit(hit);
    if (!neighborHit) return null;
    return connectedArcAtTileEdge(neighborHit.index, neighborHit.dir, neighborHit.offset, report)
      || connectedGraphSpokeAtTileEdge(neighborHit.index, neighborHit.dir, neighborHit.offset, report);
  }

  function connectedGraphSpokeAtEdgeHit(hit, report) {
    if (!hit || !report || !report.spokeComponents) return null;
    const direct = connectedGraphSpokeAtTileEdge(hit.index, hit.dir, hit.offset, report);
    if (direct) return direct;

    const neighborHit = matchingNeighborEdgeHit(hit);
    if (!neighborHit) return null;
    return connectedGraphSpokeAtTileEdge(neighborHit.index, neighborHit.dir, neighborHit.offset, report);
  }

  function connectedGraphSpokeAtTileEdge(index, dir, offset, report) {
    const spokes = normalizeVertexTile(state.tiles[index]);
    const spokeIndex = spokes.findIndex((candidate) => candidate === dir);
    if (spokeIndex < 0) return null;
    const component = report.spokeComponents[index]
      ? report.spokeComponents[index][spokeIndex]
      : null;
    if (!Number.isInteger(component) || component < 0) return null;
    return {
      index,
      dir,
      pairIndex: spokeIndex,
      component,
      offset: copyOffsetRecord(offset)
    };
  }

  function applyPickedComponent() {
    if (state.pickedComponent == null) return;
    if (isDualGraph()) {
      applyPickedDualComponent();
      return;
    }
    const report = analyze();
    const keepComponent = state.pickedComponent;
    let changed = false;

    state.tiles = state.tiles.map((tile, tileIndex) => {
      if (!tileExists(tileIndex)) return null;
      const arcs = normalizeTile(tile);
      if (!arcs.length) {
        if (tile != null) changed = true;
        return null;
      }
      const components = report.arcComponents[tileIndex] || [];
      const kept = arcs.filter((_, arcIndex) => components[arcIndex] === keepComponent);
      if (kept.length === arcs.length) return cloneTile(tile);
      changed = true;
      return kept.length ? kept.map((pair) => pair.slice(0, 2)) : null;
    });

    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
    if (changed) state.edits += 1;
    updateReport(false);
  }

  function applyPickedDualComponent() {
    const report = analyze();
    const keepComponent = state.pickedComponent;
    let changed = false;

    state.tiles = state.tiles.map((tile, tileIndex) => {
      if (!tileExists(tileIndex)) return null;
      if (isTileEmpty(tile)) return null;
      if (isVertexTileValue(tile)) {
        const spokes = normalizeVertexTile(tile);
        const components = report.spokeComponents[tileIndex] || [];
        const kept = spokes.filter((_, spokeIndex) => components[spokeIndex] === keepComponent);

        // If no spokes are kept, remove the vertex entirely (including isolated vertices)
        if (kept.length === 0) {
          if (spokes.length > 0) changed = true;
          return null;
        }

        const nextTile = vertexTileFromDirs(kept);
        if (tilesEqual(tile, nextTile)) return cloneTile(tile);
        changed = true;
        return nextTile;
      }

      const arcs = normalizeTile(tile);
      const components = report.arcComponents[tileIndex] || [];
      const kept = arcs.filter((_, arcIndex) => components[arcIndex] === keepComponent);
      const nextTile = kept.map((pair) => pair.slice(0, 2));
      if (tilesEqual(tile, nextTile)) return cloneTile(tile);
      changed = true;
      return nextTile.length ? nextTile : null;
    });

    state.pickedComponent = null;
    state.pickedAnchor = null;
    state.pickHoverHit = null;
    if (changed) state.edits += 1;
    updateReport(false);
  }

  function updatePickHoverFromPoint(clientX, clientY, redraw = true) {
    if (state.inputMode !== 'pick') return false;
    const hit = edgeHitTest(clientX, clientY, DRAW_START_EDGE_RATIO);
    const report = analyze();
    const component = hit ? componentAtEdgeHit(hit, report) : null;
    return setPickHoverHit(hit ? pickHoverHitFromEdgeHit(hit, component) : null, redraw);
  }

  function pickHoverHitFromEdgeHit(hit, component) {
    return {
      index: hit.index,
      dir: hit.dir,
      component,
      offset: copyOffsetRecord(hit.offset)
    };
  }

  function setPickHoverHit(hit, redraw = true) {
    const next = hit
      ? {
        index: hit.index,
        dir: hit.dir,
        component: hit.component,
        offset: copyOffsetRecord(hit.offset)
      }
      : null;
    if (samePickHoverHit(state.pickHoverHit, next)) return false;
    state.pickHoverHit = next;
    if (redraw) draw(analyze());
    return true;
  }

  function clearPickHoverHit(redraw = true) {
    if (!state.pickHoverHit) return false;
    state.pickHoverHit = null;
    if (redraw) draw(analyze());
    return true;
  }

  function samePickHoverHit(left, right) {
    if (!left || !right) return left === right;
    return left.index === right.index
      && left.dir === right.dir
      && left.component === right.component
      && Math.abs(left.offset.x - right.offset.x) < 0.001
      && Math.abs(left.offset.y - right.offset.y) < 0.001;
  }

  function isBackgroundBoundaryAction() {
    return state.backgroundAction === 'boundary'
      || state.backgroundAction === 'glue-boundary'
      || state.backgroundAction === 'reverse-glue';
  }

  function isBackgroundGlueAction() {
    return state.backgroundAction === 'glue-boundary';
  }

  function isBackgroundReverseGlueAction() {
    return state.backgroundAction === 'reverse-glue';
  }

  function isBackgroundBilliardAction() {
    return state.backgroundAction === 'billiard';
  }

  function isClosedBackgroundSurface(report = null) {
    if (!isGluedBoundaryMode()) return false;
    const background = report && report.background ? report.background : analyzeBackgroundSpace();
    return !!(background && background.closedSurface);
  }

  function shouldShowBackgroundCusps(report = null) {
    if (!state.showCusps || !isGluedBoundaryMode()) return false;
    const background = report && report.background ? report.background : analyzeBackgroundSpace();
    if (!background || background.existing <= 0) return false;
    return hasRealBlackBackgroundBoundaryEdges() || !!background.closedSurface;
  }

  function backgroundEdgeHitTest(clientX, clientY) {
    if (!isGluedBoundaryMode()) return null;
    const hit = isBackgroundGlueAction() || isBackgroundReverseGlueAction()
      ? boundaryEdgeHitTest(clientX, clientY)
      : sharedEdgeHitTest(clientX, clientY);
    if (!hit) return null;
    if (isBackgroundReverseGlueAction() && !gluedPairForBoundaryEdge({ index: hit.index, dir: hit.dir })) return null;
    return hit;
  }

  function sameBackgroundEdgeHit(left, right) {
    if (!left || !right) return left === right;
    if (left.nextIndex == null || right.nextIndex == null) return boundaryEdgeKey(left) === boundaryEdgeKey(right);
    return cutEdgeKey(left.index, left.nextIndex) === cutEdgeKey(right.index, right.nextIndex);
  }

  function sameBackgroundCuspHit(left, right) {
    if (!left || !right) return left === right;
    return left.id === right.id;
  }

  function handlePointerDown(event) {
    const reverseClick = event.button === 2 && state.inputMode === 'draw' && !isDualGraph();
    if (event.pointerType === 'mouse' && event.button !== 0 && !reverseClick) return;
    if (beginBackgroundHomologyCordDrag(event) || state.backgroundAction === 'loops') {
      event.preventDefault();
      return;
    }
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (state.wrapped && activePointers.size >= 2) {
      clearLongPressTimer();
      pointerState = null;
      startPinch();
      refs.canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }

    if (state.inputMode === 'background') {
      beginBackgroundGesture(event);
      event.preventDefault();
      return;
    }
    if (state.inputMode === 'draw') {
      if (isDrawGestureAction()) {
        if (shouldDrawDualGraphVertex(event.clientX, event.clientY)) beginDualGraphDrawGesture(event);
        else beginDrawGesture(event);
      }
      else beginDrawTileActionGesture(event);
      event.preventDefault();
      return;
    }
    if (state.inputMode === 'pick') {
      beginPickGesture(event);
      event.preventDefault();
      return;
    }
    if (isDecorationMode()) {
      const hit = decorationHitFromPoint(event.clientX, event.clientY);
      pointerState = {
        id: event.pointerId,
        index: hit && hit.type === 'vertex' ? hit.index : -1,
        decorationHit: hit,
        x: event.clientX,
        y: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        moved: false
      };
      refs.canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (!isTilingMode()) {
      refs.canvas.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }

    const hit = hitTest(event.clientX, event.clientY);
    const existingTile = hit >= 0 && tileExists(hit) ? state.tiles[hit] : null;
    pointerState = {
      id: event.pointerId,
      index: hit,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    state.drag = !isTileEmpty(existingTile) ? {
      type: 'canvas',
      sourceIndex: hit,
      tile: cloneTile(existingTile),
      active: false
    } : null;
    longPressFired = false;
    refs.canvas.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function handlePointerMove(event) {
    if (activePointers.has(event.pointerId)) {
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (state.wrapped && pinchState && activePointers.size >= 2) {
      updatePinch();
      event.preventDefault();
      return;
    }
    if (moveBackgroundHomologyCordDrag(event)) {
      event.preventDefault();
      return;
    }

    if (state.inputMode === 'background') {
      updateBackgroundGesture(event);
      event.preventDefault();
      return;
    }
    if (drawState && event.pointerId === drawState.pointerId) {
      if (pointerState && event.pointerId === pointerState.id) {
        const dx = event.clientX - pointerState.x;
        const dy = event.clientY - pointerState.y;
        if (Math.hypot(dx, dy) > 10) pointerState.moved = true;
      }
      updateDrawGesture(event);
      event.preventDefault();
      return;
    }
    if (state.inputMode === 'draw' && !isDrawGestureAction()) {
      updateDrawTileActionGesture(event);
      event.preventDefault();
      return;
    }
    if (state.inputMode === 'pick') {
      updatePickGesture(event);
      event.preventDefault();
      return;
    }
    if (isDecorationMode()) {
      if (!pointerState || event.pointerId !== pointerState.id) return;
      const dx = event.clientX - pointerState.x;
      const dy = event.clientY - pointerState.y;
      if (Math.hypot(dx, dy) > 10) pointerState.moved = true;
      event.preventDefault();
      return;
    }
    if (!isTilingMode()) return;

    if (!pointerState || event.pointerId !== pointerState.id) return;
    const dx = event.clientX - pointerState.x;
    const dy = event.clientY - pointerState.y;
    if (Math.hypot(dx, dy) > 10) {
      pointerState.moved = true;
      clearLongPressTimer();
    }
    if (state.drag && state.drag.type === 'canvas' && pointerState.moved) {
      const wasActive = state.drag.active;
      state.drag.active = true;
      if (!wasActive) startTileDragGhost(event.clientX, event.clientY, state.drag.tile);
      moveTileDragGhost(event.clientX, event.clientY);
      updateDragPreview(event.clientX, event.clientY);
      event.preventDefault();
      return;
    }
    if (state.wrapped && pointerState.moved) {
      panViewByClientDelta(event.clientX - pointerState.lastX, event.clientY - pointerState.lastY);
      pointerState.lastX = event.clientX;
      pointerState.lastY = event.clientY;
      event.preventDefault();
    }
  }

  function handlePointerUp(event) {
    if (finishBackgroundHomologyCordDrag(event)) return;
    if (state.inputMode === 'background') {
      finishBackgroundGesture(event);
      clearPointerState(event);
      return;
    }
    if (drawState && event.pointerId === drawState.pointerId) {
      if (isDualGraph()) handleDrawClick(event);
      finishDrawGesture(event);
      clearPointerState(event);
      return;
    }
    if (state.inputMode === 'draw' && !isDrawGestureAction()) {
      handleDrawTileActionClick(event);
      clearPointerState(event);
      return;
    }
    if (state.inputMode === 'pick') {
      finishPickGesture(event);
      clearPointerState(event);
      return;
    }
    if (isDecorationMode()) {
      if (pointerState && event.pointerId === pointerState.id && !pointerState.moved) {
        const hit = decorationHitFromPoint(event.clientX, event.clientY);
        if (sameDecorationHit(hit, pointerState.decorationHit)) scheduleDecorationClick(hit);
      }
      clearPointerState(event);
      return;
    }
    if (!isTilingMode()) {
      clearPointerState(event);
      return;
    }
    if (!pointerState || event.pointerId !== pointerState.id) {
      clearPointerState(event);
      return;
    }
    clearLongPressTimer();
    const overCanvas = isOverCanvas(event.clientX, event.clientY);
    const dragging = state.drag?.type === 'canvas' && state.drag.active;
    // Full cells meet at the nearest-cell boundary. Include the shared edge despite rounding.
    const hit = overCanvas ? hitTest(event.clientX, event.clientY, dragging ? { radiusScale: 1 + 1e-9 } : undefined) : -1;
    if (dragging) {
      if (hit < 0) deleteTile(state.drag.sourceIndex);
      else moveTile(state.drag.sourceIndex, hit);
      clearEditorDrag();
      clearPointerState(event);
      return;
    }
    if (!pointerState.moved && hit === pointerState.index && hit >= 0 && tileExists(hit) && !longPressFired) {
      if (!isTileEmpty(state.tiles[hit])) editExistingTile(hit, 1);
      else if (!isTileEmpty(state.selectedTile)) placeTile(hit, state.selectedTile);
    }
    clearEditorDrag();
    clearPointerState(event);
  }

  function handlePointerCancel(event) {
    if (finishBackgroundHomologyCordDrag(event)) return;
    if (drawState?.pointerId === event.pointerId) cancelDrawGesture();
    clearPointerState(event);
  }

  function beginBackgroundGesture(event) {
    const isBilliard = isBackgroundBilliardAction();
    const cusp = isBilliard ? null : backgroundCuspHitTest(event.clientX, event.clientY);
    const edge = !isBilliard && isBackgroundBoundaryAction() ? backgroundEdgeHitTest(event.clientX, event.clientY) : null;
    const hit = isBilliard || isBackgroundBoundaryAction() ? -1
      : hitTest(event.clientX, event.clientY, { includeRemoved: true, radiusScale: 0.96 });
    pointerState = {
      id: event.pointerId,
      index: hit,
      backgroundEdge: edge,
      backgroundCusp: cusp,
      x: event.clientX,
      y: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      moved: false
    };
    state.drag = null;
    clearDrawPreviewHit(false);
    if (isBilliard) updateBackgroundBilliardAim(event.clientX, event.clientY, false);
    const edgeChanged = !sameBackgroundEdgeHit(edge, state.backgroundHoverEdge);
    const cuspChanged = !sameBackgroundCuspHit(cusp, state.backgroundHoverCusp);
    if (hit !== state.hoverIndex || edgeChanged || cuspChanged) {
      state.hoverIndex = hit;
      state.backgroundHoverEdge = edge;
      state.backgroundHoverCusp = cusp;
      syncMainCanvasCursor();
      draw(analyze());
    }
    refs.canvas.setPointerCapture(event.pointerId);
  }

  function updateBackgroundGesture(event) {
    if (!pointerState || event.pointerId !== pointerState.id) return;
    const dx = event.clientX - pointerState.x;
    const dy = event.clientY - pointerState.y;
    if (Math.hypot(dx, dy) > 10) pointerState.moved = true;
    const isBilliard = isBackgroundBilliardAction();
    const cusp = isBilliard ? null : backgroundCuspHitTest(event.clientX, event.clientY);
    const edge = !isBilliard && isBackgroundBoundaryAction() ? backgroundEdgeHitTest(event.clientX, event.clientY) : null;
    const hit = isBilliard || isBackgroundBoundaryAction() ? -1
      : hitTest(event.clientX, event.clientY, { includeRemoved: true, radiusScale: 0.96 });
    const aimChanged = isBilliard ? updateBackgroundBilliardAim(event.clientX, event.clientY, false) : false;
    const edgeChanged = !sameBackgroundEdgeHit(edge, state.backgroundHoverEdge);
    const cuspChanged = !sameBackgroundCuspHit(cusp, state.backgroundHoverCusp);
    if (hit !== state.hoverIndex || edgeChanged || cuspChanged || aimChanged) {
      state.hoverIndex = hit;
      state.backgroundHoverEdge = edge;
      state.backgroundHoverCusp = cusp;
      syncMainCanvasCursor();
      draw(analyze());
    }
  }

  function finishBackgroundGesture(event) {
    if (!pointerState || event.pointerId !== pointerState.id) return;
    if (isBackgroundBilliardAction()) {
      if (!pointerState.moved && isOverCanvas(event.clientX, event.clientY)) {
        handleBackgroundBilliardClick(event.clientX, event.clientY);
      }
      return;
    }
    const cusp = isOverCanvas(event.clientX, event.clientY)
      ? backgroundCuspHitTest(event.clientX, event.clientY)
      : null;
    const edge = isOverCanvas(event.clientX, event.clientY) && isBackgroundBoundaryAction()
      ? backgroundEdgeHitTest(event.clientX, event.clientY)
      : null;
    const hit = isOverCanvas(event.clientX, event.clientY) && !isBackgroundBoundaryAction()
      ? hitTest(event.clientX, event.clientY, { includeRemoved: true, radiusScale: 0.96 })
      : -1;
    if (!pointerState.moved && cusp && sameBackgroundCuspHit(cusp, pointerState.backgroundCusp)) {
      selectBackgroundCusp(cusp);
    } else if (!pointerState.moved && isBackgroundBoundaryAction() && sameBackgroundEdgeHit(edge, pointerState.backgroundEdge)) {
      if (isBackgroundReverseGlueAction()) {
        reverseGluedBoundaryGroupAt(edge);
      } else if (isBackgroundGlueAction()) {
        if (state.backgroundMultiEdges) toggleGlueBoundaryMulti(edge);
        else toggleGlueBoundary(edge);
      }
      else toggleBackgroundBoundary(edge);
    } else if (!pointerState.moved && hit === pointerState.index && hit >= 0) {
      toggleBackgroundTile(hit);
    }
  }

  function clearPointerState(event) {
    clearLongPressTimer();
    if (event) activePointers.delete(event.pointerId);
    if (activePointers.size < 2) pinchState = null;
    if (event && pointerState && event.pointerId === pointerState.id && refs.canvas.releasePointerCapture) {
      try { refs.canvas.releasePointerCapture(event.pointerId); } catch (_) {}
    }
    pointerState = null;
    syncMainCanvasCursor();
    if (!state.drag || state.drag.type === 'canvas') clearEditorDrag();
    longPressFired = false;
  }

  function handleWheel(event) {
    if (!state.wrapped) return;
    event.preventDefault();
    const factor = Math.exp(-event.deltaY * 0.0015);
    zoomAtClientPoint(event.clientX, event.clientY, state.viewScale * factor);
  }

  function startPinch() {
    const pair = firstTwoPointers();
    if (!pair) return;
    pinchState = {
      distance: pointerDistance(pair[0], pair[1]),
      center: pointerCenter(pair[0], pair[1])
    };
  }

  function updatePinch() {
    const pair = firstTwoPointers();
    if (!pair || !pinchState || pinchState.distance <= 0) return;
    const center = pointerCenter(pair[0], pair[1]);
    const distance = pointerDistance(pair[0], pair[1]);
    const nextScale = state.viewScale * (distance / pinchState.distance);
    zoomAtClientPoint(center.x, center.y, nextScale, false);
    panViewByClientDelta(center.x - pinchState.center.x, center.y - pinchState.center.y, false);
    pinchState = { distance, center };
    refreshExport();
    draw(analyze());
  }

  function firstTwoPointers() {
    const pointers = Array.from(activePointers.values());
    if (pointers.length < 2) return null;
    return [pointers[0], pointers[1]];
  }

  function pointerDistance(left, right) {
    return Math.hypot(left.x - right.x, left.y - right.y);
  }

  function pointerCenter(left, right) {
    return {
      x: (left.x + right.x) / 2,
      y: (left.y + right.y) / 2
    };
  }

  function panViewByClientDelta(clientDx, clientDy, redraw = true) {
    const delta = clientDeltaToLogical(clientDx, clientDy);
    state.viewX += delta.x;
    state.viewY += delta.y;
    normalizeViewOffset();
    if (redraw) {
      refreshExport();
      draw(analyze());
    }
  }

  function zoomAtClientPoint(clientX, clientY, scale, redraw = true) {
    if (!geometry) resizeCanvas();
    const nextScale = clamp(scale, MIN_VIEW_SCALE, MAX_VIEW_SCALE);
    const point = clientPointToLogical(clientX, clientY);
    const center = { x: geometry.width / 2, y: geometry.height / 2 };
    const worldX = center.x + ((point.x - center.x - state.viewX) / state.viewScale);
    const worldY = center.y + ((point.y - center.y - state.viewY) / state.viewScale);
    state.viewScale = nextScale;
    state.viewX = point.x - center.x - (nextScale * (worldX - center.x));
    state.viewY = point.y - center.y - (nextScale * (worldY - center.y));
    normalizeViewOffset();
    if (redraw) {
      refreshExport();
      draw(analyze());
    }
  }

  function resetView(redraw = true) {
    state.viewScale = 1;
    state.viewX = 0;
    state.viewY = 0;
    if (redraw) {
      refreshExport();
      draw(analyze());
    }
  }

  function normalizeViewOffset() {
    if (!geometry || !isPeriodicWrappedView()) return;
    const a = {
      x: geometry.periodA.x * state.viewScale,
      y: geometry.periodA.y * state.viewScale
    };
    const b = {
      x: geometry.periodB.x * state.viewScale,
      y: geometry.periodB.y * state.viewScale
    };
    const det = (a.x * b.y) - (a.y * b.x);
    if (Math.abs(det) < 0.0001) return;
    const u = ((state.viewX * b.y) - (state.viewY * b.x)) / det;
    const v = ((a.x * state.viewY) - (a.y * state.viewX)) / det;
    const wholeU = Math.round(u);
    const wholeV = Math.round(v);
    state.viewX -= (wholeU * a.x) + (wholeV * b.x);
    state.viewY -= (wholeU * a.y) + (wholeV * b.y);
  }

  function clientPointToLogical(clientX, clientY) {
    const rect = refs.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left) * geometry.width / rect.width,
      y: (clientY - rect.top) * geometry.height / rect.height
    };
  }

  function clientDeltaToLogical(clientDx, clientDy) {
    const rect = refs.canvas.getBoundingClientRect();
    return {
      x: clientDx * geometry.width / rect.width,
      y: clientDy * geometry.height / rect.height
    };
  }

  function clearLongPressTimer() {
    if (longPressTimer !== null) window.clearTimeout(longPressTimer);
    longPressTimer = null;
  }

  function analyze() {
    return isDualGraph() ? analyzeDualGraph() : analyzeLinkMosaic();
  }

  function analyzeLinkMosaic() {
    const total = state.rows * state.cols;
    const lattice = getLattice();
    const active = state.tiles.reduce((count, tile, index) => count + (!tileExists(index) || isTileEmpty(tile) ? 0 : 1), 0);
    const parent = [];
    const rank = [];
    const portIds = new Map();
    const portMeta = [];
    const arcPortIds = Array.from({ length: total }, () => []);
    let openEnds = 0;
    let alignedEdges = 0;
    let edgeCount = 0;

    const portKey = (index, dir) => `${index}:${dir}`;
    const ensurePort = (index, dir) => {
      const key = portKey(index, dir);
      if (portIds.has(key)) return portIds.get(key);
      const id = parent.length;
      portIds.set(key, id);
      parent[id] = id;
      rank[id] = 0;
      portMeta[id] = { index, dir };
      return id;
    };
    const connectPorts = (left, right) => {
      edgeCount += 1;
      union(parent, rank, left, right);
    };

    for (let index = 0; index < total; index += 1) {
      if (!tileExists(index)) continue;
      normalizeTile(state.tiles[index]).forEach((pair, pairIndex) => {
        const left = ensurePort(index, pair[0]);
        const right = ensurePort(index, pair[1]);
        arcPortIds[index][pairIndex] = left;
        connectPorts(left, right);
      });
    }

    portMeta.forEach((port, id) => {
      const next = connectedSurfaceNeighbor(port.index, port.dir, lattice);
      if (!next) {
        openEnds += 1;
        return;
      }
      const nextId = portIds.get(portKey(next.index, next.dir));
      if (nextId == null) {
        openEnds += 1;
        return;
      }
      if (id < nextId) {
        alignedEdges += 1;
        connectPorts(id, nextId);
      }
    });

    const roots = parent.map((_, index) => find(parent, index));
    const rootToComponent = new Map();
    roots.forEach((root) => {
      if (!rootToComponent.has(root)) rootToComponent.set(root, rootToComponent.size);
    });
    const components = rootToComponent.size;
    const cycles = Math.max(0, edgeCount - parent.length + components);
    const arcComponents = arcPortIds.map((tilePorts) => (
      tilePorts.map((portId) => rootToComponent.get(find(parent, portId)) ?? -1)
    ));

    let label = active === 0 ? 'empty' : 'editing';
    let message = active === 0 ? 'empty canvas' : `${openEnds} open end${openEnds === 1 ? '' : 's'}`;

    if (active > 0 && openEnds === 0) {
      label = 'closed';
      message = cycles > 0 ? `${cycles} cycle${cycles === 1 ? '' : 's'}` : 'closed line work';
    } else if (components > 1) {
      message = `${components} component${components === 1 ? '' : 's'}, ${openEnds} open end${openEnds === 1 ? '' : 's'}`;
    }

    return {
      total,
      active,
      background: analyzeBackgroundSpace(),
      alignedEdges,
      openEnds,
      components,
      cycles,
      label,
      message,
      arcComponents
    };
  }

  function analyzeDualGraph() {
    const total = state.rows * state.cols;
    const lattice = getLattice();
    const active = state.tiles.reduce((count, tile, index) => count + (!tileExists(index) || isTileEmpty(tile) ? 0 : 1), 0);
    const parent = [];
    const rank = [];
    const nodeIds = new Map();
    const portIds = new Map();
    const portMeta = [];
    const arcPortIds = Array.from({ length: total }, () => []);
    const spokePortIds = Array.from({ length: total }, () => []);
    let openEnds = 0;
    let alignedEdges = 0;
    let edgeCount = 0;

    const ensureNode = (key) => {
      if (nodeIds.has(key)) return nodeIds.get(key);
      const id = parent.length;
      nodeIds.set(key, id);
      parent[id] = id;
      rank[id] = 0;
      return id;
    };
    const ensureVertex = (index) => ensureNode(`v:${index}`);
    const ensurePort = (index, dir) => {
      const key = `p:${index}:${dir}`;
      if (portIds.has(key)) return portIds.get(key);
      const id = ensureNode(key);
      portIds.set(key, id);
      portMeta.push({ index, dir, id });
      return id;
    };
    const connectNodes = (left, right) => {
      edgeCount += 1;
      union(parent, rank, left, right);
    };

    for (let index = 0; index < total; index += 1) {
      if (!tileExists(index) || isTileEmpty(state.tiles[index])) continue;
      const arcs = normalizeTile(state.tiles[index]);
      arcs.forEach((pair, pairIndex) => {
        const left = ensurePort(index, pair[0]);
        const right = ensurePort(index, pair[1]);
        arcPortIds[index][pairIndex] = left;
        connectNodes(left, right);
      });

      if (isVertexTileValue(state.tiles[index])) {
        const vertex = ensureVertex(index);
        normalizeVertexTile(state.tiles[index]).forEach((dir, spokeIndex) => {
          const port = ensurePort(index, dir);
          spokePortIds[index][spokeIndex] = port;
          connectNodes(vertex, port);
        });
      }
    }

    portMeta.forEach((port) => {
      const next = connectedSurfaceNeighbor(port.index, port.dir, lattice);
      if (!next) {
        openEnds += 1;
        return;
      }
      const nextId = portIds.get(`p:${next.index}:${next.dir}`);
      if (nextId == null) {
        openEnds += 1;
        return;
      }
      if (port.id < nextId) {
        alignedEdges += 1;
        connectNodes(port.id, nextId);
      }
    });

    const roots = parent.map((_, index) => find(parent, index));
    const rootToComponent = new Map();
    roots.forEach((root) => {
      if (!rootToComponent.has(root)) rootToComponent.set(root, rootToComponent.size);
    });
    const components = rootToComponent.size;
    const cycles = Math.max(0, edgeCount - parent.length + components);
    const arcComponents = arcPortIds.map((tilePorts) => (
      tilePorts.map((portId) => rootToComponent.get(find(parent, portId)) ?? -1)
    ));
    const spokeComponents = spokePortIds.map((tilePorts) => (
      tilePorts.map((portId) => rootToComponent.get(find(parent, portId)) ?? -1)
    ));

    let label = active === 0 ? 'empty' : 'editing';
    let message = active === 0 ? 'empty canvas' : `${components} component${components === 1 ? '' : 's'}, ${openEnds} open end${openEnds === 1 ? '' : 's'}`;
    if (active > 0 && openEnds === 0) {
      label = 'closed';
      message = cycles > 0
        ? `${components} component${components === 1 ? '' : 's'}, ${cycles} cycle${cycles === 1 ? '' : 's'}`
        : `${components} component${components === 1 ? '' : 's'}`;
    }

    return {
      total,
      active,
      background: analyzeBackgroundSpace(),
      alignedEdges,
      openEnds,
      components,
      cycles,
      label,
      message,
      arcComponents,
      spokeComponents
    };
  }

  function analyzeBackgroundSpace() {
    const total = state.rows * state.cols;
    const lattice = getLattice();
    const parent = Array.from({ length: total }, (_, index) => index);
    const rank = Array(total).fill(0);
    let existing = 0;
    let removed = 0;
    let unmatchedBoundaries = 0;

    for (let index = 0; index < total; index += 1) {
      if (!tileExists(index)) {
        removed += 1;
        continue;
      }
      existing += 1;
      const row = Math.floor(index / state.cols);
      const col = index % state.cols;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const next = neighbor(row, col, dir, state.rows, state.cols, lattice, state.wrapped);
        if (!next) {
          const partner = gluedBoundaryPartner(index, dir);
          if (partner && tileExists(partner.index)) {
            union(parent, rank, index, partner.index);
            continue;
          }
          unmatchedBoundaries += 1;
          continue;
        }
        const nextIndex = indexOf(next.row, next.col, state.cols);
        if (!tileExists(nextIndex) || hasCutEdgeBetween(index, nextIndex)) {
          const partner = gluedBoundaryPartner(index, dir);
          if (partner && tileExists(partner.index)) {
            union(parent, rank, index, partner.index);
            continue;
          }
          unmatchedBoundaries += 1;
          continue;
        }
        if (index < nextIndex) union(parent, rank, index, nextIndex);
      }
    }

    const componentRoots = new Set();
    for (let index = 0; index < total; index += 1) {
      if (tileExists(index)) componentRoots.add(find(parent, index));
    }

    const complex = isGluedBoundaryMode() && currentBackgroundCellComplex();
    const boundaryComponents = complex ? complex.boundaryComponents : Number(!!unmatchedBoundaries);
    const backgroundBase = {
      total,
      existing,
      unmatchedBoundaries,
      boundaryComponents,
      components: componentRoots.size
    };
    const surface = analyzeBackgroundSurface(backgroundBase, complex);

    return {
      total,
      existing,
      removed,
      cutEdges: cloneCutEdgeSet().size,
      gluedEdges: cloneGluedEdges().length,
      unmatchedBoundaries,
      boundaryComponents,
      components: componentRoots.size,
      closedSurface: surface.closedSurface,
      genus: surface.genus,
      nonorientableGenus: surface.nonorientableGenus,
      orientable: surface.orientable,
      surfaceType: surface.surfaceType,
      surfaceTypeHtml: surface.surfaceTypeHtml,
      surfaceTypeTooltip: surface.surfaceTypeTooltip,
      cusps: surface.cusps,
      eulerCharacteristic: surface.eulerCharacteristic
    };
  }

  function countUngluedBackgroundBoundaryEdges() {
    const lattice = getLattice();
    let count = 0;
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        if (isUngluedBackgroundBoundaryEdge({ index, dir })) count += 1;
      }
    }
    return count;
  }

  function computeBackgroundOrientability() {
    const result = {
      edits: state.edits,
      computed: true,
      orientable: true,
      componentColors: new Map()
    };
    const total = state.rows * state.cols;
    const parent = Array.from({ length: total }, (_, index) => index);
    const rank = Array(total).fill(0);
    const parity = Array(total).fill(0);
    const lattice = getLattice();

    for (let index = 0; index < total; index += 1) {
      if (!tileExists(index)) continue;
      const row = Math.floor(index / state.cols);
      const col = index % state.cols;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const next = neighbor(row, col, dir, state.rows, state.cols, lattice, false);
        if (!next) continue;
        const nextIndex = indexOf(next.row, next.col, state.cols);
        if (index >= nextIndex || !tileExists(nextIndex) || hasCutEdgeBetween(index, nextIndex)) continue;
        if (!unionParity(parent, rank, parity, index, nextIndex, 0)) result.orientable = false;
      }
    }

    cloneGluedEdges().forEach((pair) => {
      if (!isValidBoundaryEdge(pair.first) || !isValidBoundaryEdge(pair.second)) return;
      if (!tileExists(pair.first.index) || !tileExists(pair.second.index)) return;
      const requiredDifference = pair.reversed ? 1 : 0;
      if (!unionParity(parent, rank, parity, pair.first.index, pair.second.index, requiredDifference)) {
        result.orientable = false;
      }
    });

    const roots = new Map();
    for (let index = 0; index < total; index += 1) {
      if (!tileExists(index)) continue;
      const info = findParity(parent, parity, index);
      if (!roots.has(info.root)) roots.set(info.root, { root: info.root, color: info.value });
    }
    result.componentColors = roots;
    return result;
  }

  function nextBackgroundBoundaryComponentEdge(edge) {
    const lattice = getLattice();
    let current = cloneBoundaryEdge(edge);
    const maxSteps = Math.max(1, state.rows * state.cols * lattice.sides + cloneGluedEdges().length * 2);
    for (let guard = 0; current && guard < maxSteps; guard += 1) {
      const nextEdge = {
        index: current.index,
        dir: normalizeDir(current.dir + 1, lattice.sides)
      };
      if (isUngluedBackgroundBoundaryEdge(nextEdge)) return nextEdge;
      current = backgroundBoundaryEdgeTransition(nextEdge);
    }
    return null;
  }

  function previousBackgroundBoundaryComponentEdge(edge) {
    const lattice = getLattice();
    let current = cloneBoundaryEdge(edge);
    const maxSteps = Math.max(1, state.rows * state.cols * lattice.sides + cloneGluedEdges().length * 2);
    for (let guard = 0; current && guard < maxSteps; guard += 1) {
      const previousEdge = {
        index: current.index,
        dir: normalizeDir(current.dir - 1, lattice.sides)
      };
      if (isUngluedBackgroundBoundaryEdge(previousEdge)) return previousEdge;
      current = backgroundBoundaryEdgeTransition(previousEdge);
    }
    return null;
  }

  function isUngluedBackgroundBoundaryEdge(edge) {
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized || !isValidBoundaryEdge(normalized)) return false;
    const partner = gluedBoundaryPartner(normalized.index, normalized.dir);
    return !(partner && tileExists(partner.index) && isValidBoundaryEdge(partner));
  }

  function backgroundBoundaryEdgeTransition(edge) {
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized || !tileExists(normalized.index)) return null;
    const gluedPartner = gluedBoundaryPartner(normalized.index, normalized.dir);
    if (gluedPartner && tileExists(gluedPartner.index) && isValidBoundaryEdge(gluedPartner)) {
      return cloneBoundaryEdge(gluedPartner);
    }
    const lattice = getLattice();
    const row = Math.floor(normalized.index / state.cols);
    const col = normalized.index % state.cols;
    const next = neighbor(row, col, normalized.dir, state.rows, state.cols, lattice, state.wrapped);
    if (!next) return null;
    const nextIndex = indexOf(next.row, next.col, state.cols);
    if (!tileExists(nextIndex) || hasCutEdgeBetween(normalized.index, nextIndex)) return null;
    return {
      index: nextIndex,
      dir: lattice.opposite[normalized.dir]
    };
  }

  function analyzeBackgroundSurface(background, complex) {
    const connectedSurface = !!(
      background
      && isGluedBoundaryMode()
      && background.existing > 0
      && background.components === 1
    );
    const closedSurface = !!(connectedSurface && background.unmatchedBoundaries === 0);
    if (!connectedSurface) {
      return {
        closedSurface: false,
        genus: null,
        nonorientableGenus: null,
        orientable: null,
        surfaceType: '',
        surfaceTypeHtml: '-',
        surfaceTypeTooltip: '',
        cusps: null,
        eulerCharacteristic: null,
        quotientVertices: [],
        cuspVertices: []
      };
    }

    const quotient = computeBackgroundQuotientVertices(complex);
    const faces = background.existing;
    const edges = countBackgroundSurfaceEdges(background);
    const vertices = quotient.vertices.length;
    const cuspVertices = computeBackgroundSurfaceCuspVertices(quotient.vertices);
    const eulerCharacteristic = vertices - edges + faces;
    const orientability = backgroundOrientabilityForClassification();
    const orientable = orientability ? !!orientability.orientable : true;
    const boundaryComponents = Math.max(0, Number(background.boundaryComponents) || 0);
    const genusValue = orientable
      ? (2 - boundaryComponents - eulerCharacteristic) / 2
      : null;
    const nonorientableGenusValue = orientable
      ? null
      : (2 - boundaryComponents - eulerCharacteristic);
    const genus = numericTopologyInvariant(genusValue);
    const nonorientableGenus = numericTopologyInvariant(nonorientableGenusValue);
    const classification = formatBackgroundSurfaceClassification({
      orientable,
      genus,
      nonorientableGenus,
      boundaryComponents,
      cusps: cuspVertices.length,
      closedSurface,
      eulerCharacteristic
    });

    return {
      closedSurface,
      genus,
      nonorientableGenus,
      orientable,
      surfaceType: classification.plain,
      surfaceTypeHtml: classification.html,
      surfaceTypeTooltip: classification.tooltip,
      cusps: cuspVertices.length,
      eulerCharacteristic,
      quotientVertices: quotient.vertices,
      cuspVertices
    };
  }

  function analyzeClosedBackgroundSurface(background) {
    const surface = analyzeBackgroundSurface(background);
    if (!surface.closedSurface) {
      return {
        closedSurface: false,
        genus: null,
        nonorientableGenus: null,
        orientable: surface.orientable,
        surfaceType: '',
        surfaceTypeHtml: '-',
        surfaceTypeTooltip: '',
        cusps: null,
        eulerCharacteristic: null,
        quotientVertices: [],
        cuspVertices: []
      };
    }
    return surface;
  }

  function countBackgroundSurfaceEdges(background = null) {
    const lattice = getLattice();
    let internalEdges = 0;
    let gluedEdges = 0;
    let boundaryEdges = 0;
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      const row = Math.floor(index / state.cols);
      const col = index % state.cols;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const next = neighbor(row, col, dir, state.rows, state.cols, lattice, state.wrapped);
        if (!next) continue;
        const nextIndex = indexOf(next.row, next.col, state.cols);
        if (index < nextIndex && tileExists(nextIndex) && !hasCutEdgeBetween(index, nextIndex)) {
          internalEdges += 1;
        }
      }
    }
    cloneGluedEdges().forEach((pair) => {
      if (isValidBoundaryEdge(pair.first) && isValidBoundaryEdge(pair.second)) gluedEdges += 1;
    });
    if (background && background.unmatchedBoundaries > 0) {
      boundaryEdges = countUngluedBackgroundBoundaryEdges();
    }
    return internalEdges + gluedEdges + boundaryEdges;
  }

  function computeBackgroundSurfaceCuspVertices(vertices = null) {
    if (!hasRealBlackBackgroundBoundaryEdges()) {
      return backgroundCuspVerticesFromQuotient(vertices || computeBackgroundQuotientVertices().vertices);
    }
    return computeDisplayedBackgroundCuspVertices()
      .filter(isBackgroundConeCusp)
      .sort(compareBackgroundCusps);
  }

  function backgroundOrientabilityForClassification() {
    const cached = state.backgroundOrientability;
    if (cached && cached.edits === state.edits && cached.computed) return cached;
    return computeBackgroundOrientability();
  }

  function numericTopologyInvariant(value) {
    if (!Number.isFinite(value)) return null;
    const rounded = Math.round(value);
    return Math.abs(value - rounded) < 1e-6 ? rounded : Number(value.toFixed(3));
  }

  function formatBackgroundSurfaceClassification(surface) {
    const orientable = !!(surface && surface.orientable);
    const boundaryComponents = Math.max(0, Number(surface && surface.boundaryComponents) || 0);
    const cusps = Math.max(0, Number(surface && surface.cusps) || 0);
    const genus = surface ? surface.genus : null;
    const nonorientableGenus = surface ? surface.nonorientableGenus : null;
    const compact = orientable
      ? formatOrientableSurfaceSymbol(genus, boundaryComponents, cusps)
      : formatNonorientableSurfaceSymbol(nonorientableGenus, boundaryComponents, cusps);
    const tooltip = orientable
      ? formatOrientableSurfaceTooltip(genus, boundaryComponents, cusps)
      : formatNonorientableSurfaceTooltip(nonorientableGenus, boundaryComponents, cusps);
    return {
      plain: compact.plain,
      html: `<span class="tooltip-label" tabindex="0" data-tooltip="${escapeHtmlAttribute(tooltip)}">${compact.html}</span>`,
      tooltip
    };
  }

  function formatOrientableSurfaceSymbol(genus, boundaryComponents, cusps) {
    const g = formatTopologyNumber(genus);
    const b = formatTopologyNumber(boundaryComponents);
    if (boundaryComponents === 0) {
      const cuspSuffix = cusps > 0 ? `,${formatTopologyNumber(cusps)}` : '';
      return {
        plain: `M_${g}${cuspSuffix}`,
        html: `&#x1D4DC;<sub>${g}${cuspSuffix}</sub>`
      };
    }
    const cuspPlain = cusps > 0 ? `^${formatTopologyNumber(cusps)}` : '';
    const cuspHtml = cusps > 0 ? `<sup>${formatTopologyNumber(cusps)}</sup>` : '';
    return {
      plain: `Sigma_${g},${b}${cuspPlain}`,
      html: `&Sigma;<sub>${g},${b}</sub>${cuspHtml}`
    };
  }

  function formatNonorientableSurfaceSymbol(nonorientableGenus, boundaryComponents, cusps) {
    const h = formatTopologyNumber(nonorientableGenus);
    const b = formatTopologyNumber(boundaryComponents);
    const cuspPlain = cusps > 0 ? `^${formatTopologyNumber(cusps)}` : '';
    const cuspHtml = cusps > 0 ? `<sup>${formatTopologyNumber(cusps)}</sup>` : '';
    return {
      plain: `N_${h},${b}${cuspPlain}`,
      html: `N<sub>${h},${b}</sub>${cuspHtml}`
    };
  }

  function formatOrientableSurfaceTooltip(genus, boundaryComponents, cusps) {
    const base = Number(genus) === 0 ? 'S^2' : `T_${formatTopologyNumber(genus)}`;
    const holesText = boundaryComponents === 0
      ? 'no holes'
      : `${boundaryComponents} hole${boundaryComponents === 1 ? '' : 's'}`;
    const cuspText = `${cusps} cusp${cusps === 1 ? '' : 's'}`;
    return `${base} with ${holesText}, ${cuspText}`;
  }

  function formatNonorientableSurfaceTooltip(nonorientableGenus, boundaryComponents, cusps) {
    const holesText = boundaryComponents === 0
      ? 'no holes'
      : `${boundaryComponents} hole${boundaryComponents === 1 ? '' : 's'}`;
    const cuspText = `${cusps} cusp${cusps === 1 ? '' : 's'}`;
    return `P_${formatTopologyNumber(nonorientableGenus)} with ${holesText}, ${cuspText}`;
  }

  function formatTopologyNumber(value) {
    if (value == null) return '?';
    return Number.isFinite(Number(value)) ? String(value) : '?';
  }

  function formatBackgroundGenusEulerPair(background) {
    if (!background || background.eulerCharacteristic == null) return '-';
    const genusValue = background.orientable === false
      ? background.nonorientableGenus
      : background.genus;
    return `(${formatTopologyNumber(genusValue)}, ${formatTopologyNumber(background.eulerCharacteristic)})`;
  }

  function escapeHtmlAttribute(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function computeBackgroundQuotientVertices(complex = currentBackgroundCellComplex()) {
    if (complex) {
      const cornerAngle = tileCornerAngle();
      const vertices = complex.vertices.map((vertex) => {
        const corners = (vertex.corners || []).map((corner) => {
          const cell = geometry && geometry.cells ? geometry.cells[corner.index] : null;
          return {
            index: corner.index,
            row: Math.floor(corner.index / state.cols),
            col: corner.index % state.cols,
            vertex: corner.vertex,
            point: cell ? tileCornerPoint(corner.index, corner.vertex) : null
          };
        });
        const entry = {
          id: '',
          angleRadians: corners.length * cornerAngle,
          corners
        };
        entry.id = backgroundCuspKey(entry);
        entry.representative = corners[0] || null;
        entry.angleDegrees = entry.angleRadians * 180 / Math.PI;
        return entry;
      }).sort(compareBackgroundCusps);
      vertices.forEach((entry, index) => { entry.label = `V${index + 1}`; });
      return { vertices };
    }
    const lattice = getLattice();
    const cornerCount = state.rows * state.cols * lattice.sides;
    const parent = Array.from({ length: cornerCount }, (_, index) => index);
    const rank = Array(cornerCount).fill(0);
    const cornerId = (index, vertex) => (index * lattice.sides) + modulo(vertex, lattice.sides);

    const unionSurfaceEdgeCorners = (left, right, reversed = false) => {
      if (!left || !right) return;
      union(parent, rank, cornerId(left.index, left.start), cornerId(right.index, reversed ? right.start : right.end));
      union(parent, rank, cornerId(left.index, left.end), cornerId(right.index, reversed ? right.end : right.start));
    };

    // Keep every tile-local corner (T, v) separate until a real internal or
    // glued side identifies it with another corner.  Equal canvas coordinates
    // do not imply equality in the quotient: removed tiles and cuts can split
    // the vertex star into multiple points drawn at the same pixel.
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      const row = Math.floor(index / state.cols);
      const col = index % state.cols;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const next = neighbor(row, col, dir, state.rows, state.cols, lattice, state.wrapped);
        if (!next) continue;
        const nextIndex = indexOf(next.row, next.col, state.cols);
        if (index >= nextIndex || !tileExists(nextIndex) || hasCutEdgeBetween(index, nextIndex)) continue;
        unionSurfaceEdgeCorners(
          orientedBoundaryEdgeCorners(index, dir),
          orientedBoundaryEdgeCorners(nextIndex, lattice.opposite[dir])
        );
      }
    }

    cloneGluedEdges().forEach((pair) => {
      const first = cloneBoundaryEdge(pair.first);
      const second = cloneBoundaryEdge(pair.second);
      if (!isValidBoundaryEdge(first) || !isValidBoundaryEdge(second)) return;
      unionSurfaceEdgeCorners(
        orientedBoundaryEdgeCorners(first.index, first.dir),
        orientedBoundaryEdgeCorners(second.index, second.dir),
        !!pair.reversed
      );
    });

    const roots = new Map();
    const cornerAngle = tileCornerAngle();
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      for (let vertex = 0; vertex < lattice.sides; vertex += 1) {
        const root = find(parent, cornerId(index, vertex));
        if (!roots.has(root)) {
          roots.set(root, {
            id: '',
            angleRadians: 0,
            corners: []
          });
        }
        const cell = geometry && geometry.cells ? geometry.cells[index] : null;
        const point = cell ? tileCornerPoint(index, vertex) : null;
        roots.get(root).angleRadians += cornerAngle;
        roots.get(root).corners.push({
          index,
          row: Math.floor(index / state.cols),
          col: index % state.cols,
          vertex,
          point
        });
      }
    }

    const vertices = Array.from(roots.values()).map((entry) => {
      const key = backgroundCuspKey(entry);
      return {
        ...entry,
        id: key,
        representative: entry.corners[0] || null,
        angleDegrees: entry.angleRadians * 180 / Math.PI
      };
    }).sort(compareBackgroundCusps);
    vertices.forEach((entry, index) => {
      entry.label = `V${index + 1}`;
    });
    return { vertices };
  }

  function computeBackgroundCuspVertices() {
    return backgroundCuspVerticesFromQuotient(computeBackgroundQuotientVertices().vertices);
  }

  function computeBackgroundMarkedBoundaryVertices() {
    const gluedKeys = gluedBoundaryLocalCornerKeySet();
    if (!gluedKeys.size) return computeBackgroundCuspVertices();
    const vertices = computeBackgroundQuotientVertices().vertices
      .filter((entry) => (
        isBackgroundConeCusp(entry)
        || (entry.corners || []).some((corner) => gluedKeys.has(tileLocalCornerKey(corner.index, corner.vertex)))
      ))
      .sort(compareBackgroundCusps);
    let cuspIndex = 0;
    let vertexIndex = 0;
    vertices.forEach((entry) => {
      if (isBackgroundConeCusp(entry)) {
        cuspIndex += 1;
        entry.label = `C${cuspIndex}`;
      } else {
        vertexIndex += 1;
        entry.label = `B${vertexIndex}`;
      }
    });
    return vertices;
  }

  function computeDisplayedBackgroundCuspVertices() {
    if (!hasRealBlackBackgroundBoundaryEdges()) return computeBackgroundMarkedBoundaryVertices();
    const blackBoundaryKeys = realBlackBoundaryLocalCornerKeySet();
    const displayed = computeBackgroundMarkedBoundaryVertices()
      .filter((entry) => !(entry.corners || []).some((corner) => (
        blackBoundaryKeys.has(tileLocalCornerKey(corner.index, corner.vertex))
      )))
      .sort(compareBackgroundCusps);
    labelBackgroundDisplayedVertices(displayed);
    return displayed;
  }

  function labelBackgroundDisplayedVertices(vertices) {
    let cuspIndex = 0;
    let vertexIndex = 0;
    vertices.forEach((entry) => {
      if (isBackgroundConeCusp(entry)) {
        cuspIndex += 1;
        entry.label = `C${cuspIndex}`;
      } else {
        vertexIndex += 1;
        entry.label = `B${vertexIndex}`;
      }
    });
  }

  function backgroundCuspVerticesFromQuotient(vertices) {
    const cusps = (vertices || [])
      .filter(isBackgroundConeCusp)
      .sort(compareBackgroundCusps);
    cusps.forEach((entry, index) => {
      entry.label = `C${index + 1}`;
    });
    return cusps;
  }

  function gluedBoundaryLocalCornerKeySet() {
    const keys = new Set();
    cloneGluedEdges().forEach((pair) => {
      [pair.first, pair.second].forEach((edge) => {
        boundaryEdgeLocalCornerKeys(edge).forEach((key) => {
          if (key) keys.add(key);
        });
      });
    });
    return keys;
  }

  function hasRealBlackBackgroundBoundaryEdges() {
    const lattice = getLattice();
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        if (isRealBlackBackgroundBoundaryEdge({ index, dir })) return true;
      }
    }
    return false;
  }

  function realBlackBoundaryLocalCornerKeySet() {
    const keys = new Set();
    const lattice = getLattice();
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        const edge = { index, dir };
        if (!isRealBlackBackgroundBoundaryEdge(edge)) continue;
        boundaryEdgeLocalCornerKeys(edge).forEach((key) => {
          if (key) keys.add(key);
        });
      }
    }
    return keys;
  }

  function isRealBlackBackgroundBoundaryEdge(edge) {
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized) return false;
    return isBackgroundBoundaryEdge(normalized.index, normalized.dir)
      && !isGluedBoundaryEdge(normalized.index, normalized.dir);
  }

  function isBackgroundConeCusp(vertex) {
    const angle = Number(vertex && vertex.angleRadians);
    return Number.isFinite(angle) && Math.abs(angle - (Math.PI * 2)) > 1e-6;
  }

  function compareBackgroundCusps(left, right) {
    const a = left.representative || {};
    const b = right.representative || {};
    return (a.index - b.index) || (a.vertex - b.vertex) || String(left.id).localeCompare(String(right.id));
  }

  function backgroundCuspKey(cusp) {
    return (cusp.corners || [])
      .map((corner) => `${corner.index}:${corner.vertex}`)
      .sort()
      .join('|');
  }

  function boundaryEdgeLocalCornerKeys(edge) {
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized || !isValidBoundaryEdge(normalized)) return [];
    const corners = orientedBoundaryEdgeCorners(normalized.index, normalized.dir);
    return [
      tileLocalCornerKey(corners.index, corners.start),
      tileLocalCornerKey(corners.index, corners.end)
    ];
  }

  function tileLocalCornerKey(index, vertex) {
    return `${index}:${modulo(vertex, getLattice().sides)}`;
  }

  function tileCornerLogicalVertexKey(index, vertex) {
    const lattice = getLattice();
    const normalizedVertex = modulo(vertex, lattice.sides);
    const row = Math.floor(index / state.cols);
    const col = index % state.cols;
    if (lattice.shape === 'square') {
      const offsets = [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0]
      ];
      const offset = offsets[normalizedVertex] || [0, 0];
      return `s:${row + offset[0]}:${col + offset[1]}`;
    }
    const axial = offsetToAxial(row, col);
    const vertexOffsets = [
      [1, 1],
      [0, 2],
      [-1, 1],
      [-1, -1],
      [0, -2],
      [1, -1]
    ];
    const offset = vertexOffsets[normalizedVertex] || [0, 0];
    return `h:${(2 * axial.q) + axial.r + offset[0]}:${(3 * axial.r) + offset[1]}`;
  }

  function orientedBoundaryEdgeCorners(index, dir) {
    const lattice = getLattice();
    if (lattice.shape === 'square') {
      return {
        index,
        start: modulo(dir + 1, lattice.sides),
        end: modulo(dir + 2, lattice.sides)
      };
    }
    return {
      index,
      start: modulo(dir - 1, lattice.sides),
      end: modulo(dir, lattice.sides)
    };
  }

  function tileCornerAngle() {
    const lattice = getLattice();
    return lattice.shape === 'square' ? Math.PI / 2 : (2 * Math.PI / 3);
  }

  function tileCornerPoint(index, vertex) {
    if (!geometry || !geometry.cells || !geometry.cells[index]) return null;
    const cell = geometry.cells[index];
    const points = tilePoints(cell.x, cell.y, geometry.radius * 0.96);
    return points[modulo(vertex, getLattice().sides)] || null;
  }

  function tileCenterPoint(index) {
    if (!geometry || !geometry.cells || !geometry.cells[index]) return null;
    const cell = geometry.cells[index];
    return { x: cell.x, y: cell.y };
  }

  // ------------------------------------------------------------------------
  // Cellular H_1 of the glued background.  This is intentionally a thin UI
  // layer over js/background_homology.js, which also supplies the quotient
  // corners used by the existing background-space display.

  function backgroundHomologyApi() {
    return BackgroundHomology || (typeof globalThis !== 'undefined' ? globalThis.BackgroundHomology : null);
  }

  function backgroundHomologySnapshot() {
    const total = state.rows * state.cols;
    return {
      lattice: state.lattice,
      rows: state.rows,
      cols: state.cols,
      activeTiles: Array.from({ length: total }, (_, index) => tileExists(index)),
      cutEdges: Array.from(cloneCutEdgeSet()).sort(),
      gluedEdges: cloneGluedEdges().map((pair) => ({
        first: cloneBoundaryEdge(pair.first),
        second: cloneBoundaryEdge(pair.second),
        reversed: !!pair.reversed,
        group: Number.isInteger(pair.group) ? pair.group : undefined
      }))
    };
  }

  function currentBackgroundCellComplex() {
    const homology = backgroundHomologyApi();
    return homology && typeof homology.buildCellComplex === 'function'
      ? homology.buildCellComplex(backgroundHomologySnapshot())
      : null;
  }

  function isBackgroundHomologySupported(report = null) {
    if (!isGluedBoundaryMode() || !backgroundHomologyApi()) return false;
    const background = report && report.background ? report.background : analyzeBackgroundSpace();
    return !!background && background.existing > 0 && background.components === 1;
  }

  // Public programmatic entry point.  It has no UI side effects, so callers
  // can use it for their own exact calculations as well as tests.
  function analyzeBackgroundHomology() {
    const homology = backgroundHomologyApi();
    if (!homology || typeof homology.analyze !== 'function') {
      throw new Error('The background homology module is unavailable.');
    }
    return homology.analyze(backgroundHomologySnapshot());
  }

  // Public programmatic entry point.  A path is [{index, dir, direction}],
  // where direction is +1 for the tile-side orientation and -1 for reverse.
  function classifyBackgroundCircle(path) {
    const homology = backgroundHomologyApi();
    if (!homology || typeof homology.classifyPath !== 'function') {
      return { valid: false, reason: 'The background homology module is unavailable.' };
    }
    const analysis = loopState().analysis || analyzeBackgroundHomology();
    return homology.classifyPath(analysis, Array.isArray(path) ? path : []);
  }

  function knotComponentArcLoop(component, report = analyze()) {
    if (isDualGraph()) return { valid: false, reason: 'Knot homology is available only for knot/link linework.' };
    if (!Number.isInteger(component) || component < 0 || !report || !report.arcComponents) {
      return { valid: false, reason: 'Pick a knot component first.' };
    }
    const candidates = [];
    state.tiles.forEach((tile, index) => {
      if (!tileExists(index)) return;
      const pairs = normalizeTile(tile);
      const components = report.arcComponents[index] || [];
      pairs.forEach((pair, pairIndex) => {
        if (components[pairIndex] === component) candidates.push({ index, pairIndex, pair: pair.slice(0, 2) });
      });
    });
    candidates.sort((left, right) => left.index - right.index || left.pairIndex - right.pairIndex);
    if (!candidates.length) return { valid: false, reason: 'The selected knot component is no longer present.' };
    const first = candidates[0];
    const startPort = { index: first.index, pairIndex: first.pairIndex, dir: first.pair[0] };
    let current = { ...startPort };
    const loop = [];
    const visited = new Set();
    const maxSteps = (candidates.length * 2) + 1;
    for (let count = 0; count < maxSteps; count += 1) {
      const key = `${current.index}:${current.pairIndex}:${current.dir}`;
      if (visited.has(key)) return { valid: false, reason: 'The selected component does not form one closed knot traversal.' };
      visited.add(key);
      const pair = normalizeTile(state.tiles[current.index])[current.pairIndex];
      if (!pair || (pair[0] !== current.dir && pair[1] !== current.dir)) {
        return { valid: false, reason: 'The selected knot contains an invalid tile arc.' };
      }
      const toDir = pair[0] === current.dir ? pair[1] : pair[0];
      loop.push({ index: current.index, fromDir: current.dir, toDir });
      const next = connectedSurfaceNeighbor(current.index, toDir);
      if (!next) return { valid: false, reason: 'The selected knot component has open ends.' };
      const nextPairs = normalizeTile(state.tiles[next.index]);
      const nextPairIndex = nextPairs.findIndex((candidate, pairIndex) => (
        (candidate[0] === next.dir || candidate[1] === next.dir)
        && report.arcComponents[next.index]
        && report.arcComponents[next.index][pairIndex] === component
      ));
      if (nextPairIndex < 0) return { valid: false, reason: 'The selected knot component has open ends.' };
      const nextPort = { index: next.index, pairIndex: nextPairIndex, dir: next.dir };
      if (nextPort.index === startPort.index && nextPort.pairIndex === startPort.pairIndex && nextPort.dir === startPort.dir) {
        return { valid: true, arcLoop: loop };
      }
      current = nextPort;
    }
    return { valid: false, reason: 'The selected component does not form one closed knot traversal.' };
  }

  // Public programmatic entry point for the component selected by the normal
  // canvas picker.  It deliberately leaves UI state untouched.
  function classifySelectedBackgroundKnot() {
    const analysis = loopState().analysis;
    if (!analysis) return { valid: false, reason: 'Compute H₁ before classifying a knot.' };
    const report = analyze();
    const loop = knotComponentArcLoop(state.pickedComponent, report);
    if (!loop.valid) return loop;
    const homology = backgroundHomologyApi();
    if (!homology || typeof homology.classifyArcLoop !== 'function') {
      return { valid: false, reason: 'The background homology module is unavailable.' };
    }
    return homology.classifyArcLoop(analysis, loop.arcLoop);
  }

  function requestBackgroundHomology() {
    const session = spaceView.session, loops = loopState();
    if (!session || loops.computing || loops.analysis || !isBackgroundHomologySupported(boardReport)) return;
    const snapshot = backgroundHomologySnapshot();
    loops.computing = true;
    loops.error = false;
    redrawLoops();
    function finish(analysis) {
      if (session.loops !== loops) return;
      loops.computing = false;
      loops.error = !analysis;
      if (analysis) {
        loops.analysis = analysis;
        loops.basis = basisCurves(loopSurface(loops, analysis.complex), analysis);
        if (loops.drawn) loops.drawn.classText = loopClass(loops.surface, analysis, loops.drawn.sides);
      }
      session.emit('loops');
    }
    function fallback() {
      let analysis;
      try { analysis = BackgroundHomology.analyze(snapshot); } catch (error) { console.warn(error); }
      finish(analysis);
    }
    try {
      const worker = new Worker('js/background_homology_worker.js?v=20270101-basis-1');
      worker.onmessage = ({data}) => { worker.terminate(); finish(data.analysis); };
      worker.onerror = () => { worker.terminate(); fallback(); };
      worker.postMessage({snapshot});
    } catch (_) { fallback(); }
  }

  function syncBackgroundHomologyCard(report) {
    if (spaceView.role !== 'mosaic-homology') return;
    const {analysis, drawn, drawing, relaxed, show, computing, error, surface, drag} = loopState();
    const supported = isBackgroundHomologySupported(report);
    const primaryDraw = !drawn || !!analysis;
    const button = (node,key,primary) => {
      if (node.dataset.i18n !== key || node.textContent !== tk(key)) {
        node.dataset.i18n = key;
        node.textContent = tk(key);
      }
      node.classList.toggle('btn-ghost', !primary);
      node.toggleAttribute('data-shortcut-primary', primary);
    };
    button(refs.drawHomologyLoop, drawing ? 'cancel' : 'draw', primaryDraw);
    button(refs.relaxHomologyCords, relaxed ? 'reset' : 'relax', false);
    button(refs.computeHomology, computing ? 'computing' : 'compute', !primaryDraw);
    refs.computeHomology.hidden = !!analysis;
    refs.computeHomology.disabled = !supported || computing;
    refs.drawHomologyLoop.disabled = !supported;
    refs.relaxHomologyCords.disabled = !drawn && !(show && analysis?.generators.length);
    refs.showHomology.disabled = !analysis?.generators.length;
    refs.showHomology.checked = show && !refs.showHomology.disabled;
    const group = analysis ? homologyGroupText(analysis) : '';
    if (refs.homologyGroup.textContent !== group) refs.homologyGroup.textContent = group;
    const status = !supported ? tk('connected') : error ? tk('failed')
      : drawing && surface?.pen.p.length && !drag ? tk('resume') : '';
    if (refs.homologyStatus.textContent !== status) refs.homologyStatus.textContent = status;
  }

  function updateReport(manualCheck) {
    if (typeof document === 'undefined') return;
    pruneVertexDecorations();
    const report = analyze();
    if (isDualGraph()) pruneHalfEdgeDecorations();
    normalizePickedComponent(report);
    updateStatisticsChart(report);

    refs.statusBadge.textContent = report.label;
    refs.statusBadge.classList.toggle('mosaic-status-good', report.label === 'closed');
    refs.statusBadge.classList.toggle('mosaic-status-bad', report.openEnds > 0);
    refs.statusLine.textContent = manualCheck ? `checked: ${report.message}` : report.message;
    refs.statusLine.classList.toggle('mosaic-status-good', report.label === 'closed');
    refs.statusLine.classList.toggle('mosaic-status-bad', report.openEnds > 0);

    refs.infoLine.textContent = `${getLattice().label}, ${isDualGraph() ? 'graph' : 'knot/link'}, ${boundaryModeLabel()} / ${report.active} filled`;
    syncBackgroundModeControls();
    if (isGluedBoundaryMode() && state.inputMode === 'background') {
      const background = report.background || analyzeBackgroundSpace();
      if (!shouldShowBackgroundCusps(report)) {
        state.selectedBackgroundCusp = null;
        state.backgroundHoverCusp = null;
      }
      refs.statusBadge.textContent = 'background';
      refs.statusBadge.classList.remove('mosaic-status-good', 'mosaic-status-bad');
      const glueText = background.gluedEdges > 0
        ? `, ${background.gluedEdges} glued pair${background.gluedEdges === 1 ? '' : 's'}`
        : '';
      const inputHoleCount = state.inputHoles instanceof Set ? state.inputHoles.size : 0;
      const holesText = inputHoleCount > 0
        ? `, ${inputHoleCount} input hole${inputHoleCount === 1 ? '' : 's'}`
        : '';
      const surfaceText = background.surfaceType
        ? `, ${background.surfaceType}, χ=${formatTopologyNumber(background.eulerCharacteristic)}, ${background.cusps} cusp${background.cusps === 1 ? '' : 's'}`
        : '';
    const pendingGlueText = pendingGlueStatusText();
      refs.statusLine.textContent = pendingGlueText || backgroundBilliardStatusText() || selectedBackgroundCuspStatusText(background) || `${background.existing} existing tile${background.existing === 1 ? '' : 's'}, ${background.components} component${background.components === 1 ? '' : 's'}, ${background.unmatchedBoundaries} unmatched boundar${background.unmatchedBoundaries === 1 ? 'y' : 'ies'}${glueText}${holesText}${surfaceText}`;
      refs.statusLine.classList.remove('mosaic-status-good', 'mosaic-status-bad');
    }

    if (refs.diagramUnderbar && report.openEnds) {
      refs.statusLine.textContent = `${report.openEnds} open end${report.openEnds === 1 ? '' : 's'}`;
    }
    syncHyperbolicMetricForReport(report);

    updatePickControls();
    updateDisplayControls();
    updateSeifertSurfaceChart(report);
    if (!isDualGraph()) updateKnotCard(report);
    else updateDualGraphCard(report);
    refreshExport();
    draw(report);
  }

  function updateStatisticsChart(report) {
    if (!refs.out || !refs.out.tiles) return;
    if (isGluedBoundaryMode() && state.inputMode === 'background') {
      const background = report.background || analyzeBackgroundSpace();
      if (refs.out.cardLabel) refs.out.cardLabel.textContent = 'Background Space Statistics';
      if (refs.out.tilesLabel) refs.out.tilesLabel.textContent = 'Existing tiles';
      if (refs.out.openEndsLabel) refs.out.openEndsLabel.textContent = 'Unmatched boundaries';
      if (refs.out.boundaryComponentsLabel) refs.out.boundaryComponentsLabel.textContent = 'Boundary components';
      if (refs.out.boundaryComponentsRow) refs.out.boundaryComponentsRow.hidden = false;
      if (refs.out.orientableLabel) refs.out.orientableLabel.textContent = 'Orientable';
      if (refs.out.orientableRow) refs.out.orientableRow.hidden = false;
      if (refs.out.componentsLabel) refs.out.componentsLabel.textContent = 'Components';
      if (refs.out.componentsRow) refs.out.componentsRow.hidden = false;
      const hasSurfaceClassification = background.components === 1 && background.existing > 0;
      if (refs.out.surfaceTypeRow) refs.out.surfaceTypeRow.hidden = !hasSurfaceClassification;
      if (refs.out.genusRow) refs.out.genusRow.hidden = !hasSurfaceClassification;
      if (refs.out.cuspsRow) refs.out.cuspsRow.hidden = !hasSurfaceClassification;
      refs.out.tiles.textContent = `${background.existing}/${background.total}`;
      refs.out.openEnds.textContent = String(background.unmatchedBoundaries);
      if (refs.out.boundaryComponents) refs.out.boundaryComponents.textContent = String(background.boundaryComponents);
      syncBackgroundOrientabilityStatistic(background);
      refs.out.components.textContent = String(background.components);
      if (refs.out.surfaceType) refs.out.surfaceType.innerHTML = hasSurfaceClassification ? (background.surfaceTypeHtml || '-') : '-';
      if (refs.out.genusLabel) refs.out.genusLabel.textContent = background.orientable === false ? '(h, χ)' : '(g, χ)';
      if (refs.out.genus) refs.out.genus.textContent = hasSurfaceClassification
        ? formatBackgroundGenusEulerPair(background)
        : '-';
      if (refs.out.cusps) refs.out.cusps.textContent = hasSurfaceClassification ? String(background.cusps) : '-';
      return;
    }

    if (refs.out.cardLabel) refs.out.cardLabel.textContent = 'Statistics';
    if (refs.out.tilesLabel) refs.out.tilesLabel.textContent = 'Filled tiles';
    if (refs.out.openEndsLabel) refs.out.openEndsLabel.textContent = 'Open ends';
    if (refs.out.boundaryComponentsRow) refs.out.boundaryComponentsRow.hidden = true;
    if (refs.out.orientableRow) refs.out.orientableRow.hidden = true;
    if (refs.out.componentsLabel) refs.out.componentsLabel.textContent = 'Components';
    if (refs.out.componentsRow) refs.out.componentsRow.hidden = false;
    if (refs.out.surfaceTypeRow) refs.out.surfaceTypeRow.hidden = true;
    if (refs.out.genusRow) refs.out.genusRow.hidden = true;
    if (refs.out.cuspsRow) refs.out.cuspsRow.hidden = true;
    refs.out.tiles.textContent = `${report.active}/${report.total}`;
    refs.out.openEnds.textContent = String(report.openEnds);
    refs.out.components.textContent = String(report.components);
  }

  function syncBackgroundOrientabilityStatistic(background = null) {
    if (!refs.out || !refs.out.orientable) return;
    if (background && background.orientable != null) {
      refs.out.orientable.textContent = background.orientable ? 'yes' : 'no';
      refs.out.orientable.classList.toggle('mosaic-status-good', !!background.orientable);
      refs.out.orientable.classList.toggle('mosaic-status-bad', !background.orientable);
    } else {
      refs.out.orientable.textContent = '-';
      refs.out.orientable.classList.remove('mosaic-status-good', 'mosaic-status-bad');
    }
  }

  function normalizePickedComponent(report) {
    if (state.pickedAnchor) {
      const component = componentAtEdgeHit(state.pickedAnchor, report);
      if (component == null) {
        state.pickedComponent = null;
        state.pickedAnchor = null;
        return;
      }
      state.pickedAnchor.component = component;
      state.pickedComponent = component;
      return;
    }
    if (state.pickedComponent == null) return;
    const componentGroups = isDualGraph()
      ? (report.arcComponents || []).concat(report.spokeComponents || [])
      : report.arcComponents;
    const hasComponent = (componentGroups || []).some((components) => (
      components.some((component) => component === state.pickedComponent)
    ));
    if (!hasComponent) {
      state.pickedComponent = null;
      state.pickedAnchor = null;
    }
  }

  function updatePickControls() {
    if (!refs.applyPick) return;
    refs.applyPick.disabled = state.inputMode !== 'pick' || state.pickedComponent == null;
    if (refs.randomHalfEdgeLabels) refs.randomHalfEdgeLabels.disabled = !isDecorationMode();
    if (refs.clearDecorations) refs.clearDecorations.disabled = !isDecorationMode();
    if (refs.halfEdgeLabelStyle) refs.halfEdgeLabelStyle.disabled = !isDecorationMode();
    if (refs.clearVertexDecorations) refs.clearVertexDecorations.disabled = !isDecorationMode();
    if (refs.clearHalfEdgeDecorations) refs.clearHalfEdgeDecorations.disabled = !isDecorationMode();
  }

  function isPickDisplayActive() {
    return state.inputMode === 'pick' || state.displayPick;
  }

  function beginDisplayPickCapture() {
    state.displayPickInputLocked = true;
    state.displayPickReturnMode = state.inputMode;
    setInputMode('pick', { clearPick: false });
    updateInputModeLock();
  }

  function finishDisplayPickCapture(restoreMode) {
    const wasLocked = state.displayPickInputLocked;
    const returnMode = state.displayPickReturnMode || 'draw';
    state.displayPickInputLocked = false;
    state.displayPickReturnMode = 'draw';
    updateInputModeLock();
    if (wasLocked && restoreMode) {
      setInputMode(returnMode, { clearPick: false });
      return;
    }
    updateInputModePanels();
    updateDrawModeControls();
    updateReport(false);
  }

  function updateInputModeLock() {
    if (!refs.inputMode) return;
    refs.inputMode.disabled = !!state.displayPickInputLocked;
  }

  function updateKnotCard(report) {
    if (!refs.knotStatus || !refs.knotName || !refs.knotCode) return;
    const summary = identifyKnot(report);
    const showDetails = !!summary.showDetails;
    syncKnotCodeSelector(summary);
    refs.knotStatus.textContent = summary.status;
    renderKnotNames(summary);
    refs.knotCode.value = showDetails ? knotCodeForDisplay(summary) : '-';
    setKnotDetailVisibility(showDetails);
    refs.knotStatus.classList.toggle('mosaic-status-good', summary.tone === 'good');
    refs.knotStatus.classList.toggle('mosaic-status-bad', summary.tone === 'bad');
    refs.knotName.classList.toggle('mosaic-status-good', summary.tone === 'good');
    refs.knotName.classList.toggle('mosaic-status-bad', summary.tone === 'bad');
  }

  function renderKnotNames(summary) {
    refs.knotName.textContent = '';
    refs.knotName.classList.remove('mosaic-knot-links');
    const candidates = summary.candidates || [];
    if (!candidates.length) {
      refs.knotName.textContent = summary.name || '-';
      return;
    }
    refs.knotName.classList.add('mosaic-knot-links');
    candidates.forEach((candidate) => {
      const link = document.createElement('a');
      link.href = candidate.href || diagramInfoHrefFromName(candidate.name, candidate.kind || summary.kind);
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = candidate.label || candidate.name;
      refs.knotName.appendChild(link);
    });
  }

  function setKnotDetailVisibility(showDetails) {
    [
      refs.knotNameRow,
      refs.knotCodeRow
    ].forEach((element) => {
      if (element) element.hidden = !showDetails;
    });
  }

  function syncKnotCodeSelector(summary) {
    if (!refs.knotCodeKind) return;
    const dtOption = refs.knotCodeKind.querySelector('option[value="dt"]');
    const braidOption = refs.knotCodeKind.querySelector('option[value="braid"]');
    const hasDt = !!(summary && typeof summary.dt === 'string' && summary.dt.trim());
    const hasBraid = !!(summary && Array.isArray(summary.braid));
    if (dtOption) dtOption.disabled = !hasDt;
    if (braidOption) braidOption.disabled = !hasBraid;
    if (!hasDt && state.knotCodeKind === 'dt') {
      state.knotCodeKind = 'pd';
    }
    if (!hasBraid && state.knotCodeKind === 'braid') {
      state.knotCodeKind = 'pd';
    }
    refs.knotCodeKind.value = state.knotCodeKind;
  }

  function updateDualGraphCard(report) {
    if (!refs.dualGraphStatus || !refs.dualGraphCanvas) return;

    const graphData = collectDualGraphData(report);

    if (!graphData.isValid) {
      setDualGraphStatusContent(graphData.reason || 'Not available', false);
      if (refs.dualGraphInvariantsRow) refs.dualGraphInvariantsRow.hidden = true;
      if (refs.dualGraphInvariants) refs.dualGraphInvariants.innerHTML = '<span class="hint">-</span>';
      refs.dualGraphCanvasWrap.style.display = 'none';
      refs.dualGraphPlaceholder.style.display = 'block';
      state.dualGraphLayout = null;
      state.dualGraphData = null;
      state.dualGraphAnimating = false;
      state.dualGraphDragging = null;
      clearDualGraphDegenerationChart();
      state.riemannSurfaceModel = null;
      state.selectedRiemannVertex = null;
      syncDualGraphCanvasVisibility();
      return;
    }

    setDualGraphStatusContent('', true);
    if (refs.dualGraphInvariantsRow) refs.dualGraphInvariantsRow.hidden = false;
    if (refs.dualGraphInvariants) refs.dualGraphInvariants.innerHTML = formatDualGraphInvariants(graphData);
    syncDualGraphInvariantVisibility();
    refs.dualGraphCanvasWrap.style.display = 'block';
    refs.dualGraphPlaceholder.style.display = 'none';

    // Check if graph structure changed
    const structureKey = JSON.stringify({
      v: graphData.vertices.map(v => v.index),
      e: graphData.edges.map(e => [e.from, e.to]),
      l: graphData.legs.map(l => l.vertex)
    });
    const oldKey = state.dualGraphStructureKey || '';

    if (structureKey !== oldKey) {
      state.dualGraphAnimating = false;
      state.dualGraphLayout = null;
      state.dualGraphStructureKey = structureKey;
      clearDualGraphDegenerationChart();
      syncDualGraphLayoutControls();
    }

    state.dualGraphData = graphData;
    const degenerationSourceKey = dualGraphDegenerationSourceKey(graphData);
    if (state.dualGraphDegenerationSourceKey && state.dualGraphDegenerationSourceKey !== degenerationSourceKey) {
      clearDualGraphDegenerationChart();
    }
    syncDualGraphDegenerationControls(graphData);
    syncDualGraphCanvasVisibility();
    renderVisibleDualGraphVisualizations(graphData);
  }

  function setDualGraphStatusContent(text, showExport) {
    if (refs.dualGraphStatusText) {
      refs.dualGraphStatusText.textContent = showExport ? '' : (text || '-');
      refs.dualGraphStatusText.hidden = !!showExport;
    } else if (refs.dualGraphStatus) {
      refs.dualGraphStatus.textContent = showExport ? '' : (text || '-');
    }
    if (refs.exportDualGraph) refs.exportDualGraph.hidden = !showExport;
  }

  function syncDualGraphCanvasVisibility() {
    const hasLayoutView = state.showDualGraphCanvas || state.showRiemannSurfaceCanvas;
    if (refs.showDualGraphCanvas) refs.showDualGraphCanvas.checked = state.showDualGraphCanvas;
    if (refs.showRiemannSurfaceCanvas) refs.showRiemannSurfaceCanvas.checked = state.showRiemannSurfaceCanvas;
    if (refs.showAlgebraicCurveCanvas) refs.showAlgebraicCurveCanvas.checked = state.showAlgebraicCurveCanvas;
    syncDualGraphVisualizationButtons();
    if (refs.dualGraphViewWrap) refs.dualGraphViewWrap.hidden = !state.showDualGraphCanvas;
    if (refs.riemannSurfaceViewWrap) refs.riemannSurfaceViewWrap.hidden = !state.showRiemannSurfaceCanvas;
    if (refs.algebraicCurveViewWrap) refs.algebraicCurveViewWrap.hidden = !state.showAlgebraicCurveCanvas;
    if (refs.dualGraphLayoutControls) refs.dualGraphLayoutControls.hidden = !hasLayoutView;
    if (!hasLayoutView) {
      state.dualGraphAnimating = false;
      state.dualGraphDragging = null;
    }
    syncDualGraphLayoutControls();
    if (!state.showDualGraphCanvas && refs.dualGraphCanvas) refs.dualGraphCanvas.style.cursor = 'default';
    if (!state.showRiemannSurfaceCanvas) {
      state.riemannSurfaceModel = null;
      state.selectedRiemannVertex = null;
    }
    if (refs.computeLayout) refs.computeLayout.disabled = !hasLayoutView || !state.dualGraphData;
    if (refs.resetLayout) refs.resetLayout.disabled = !hasLayoutView || !state.dualGraphData;
  }

  function toggleDualGraphVisualizationView(view) {
    if (view === 'dual') state.showDualGraphCanvas = !state.showDualGraphCanvas;
    if (view === 'rs') state.showRiemannSurfaceCanvas = !state.showRiemannSurfaceCanvas;
    if (view === 'algebraic') state.showAlgebraicCurveCanvas = !state.showAlgebraicCurveCanvas;
    syncDualGraphCanvasVisibility();
    if (state.dualGraphData) renderVisibleDualGraphVisualizations(state.dualGraphData);
  }

  function syncDualGraphVisualizationButtons() {
    if (!refs.dualGraphViewButtons) return;
    refs.dualGraphViewButtons.forEach((button) => {
      const view = button.dataset.dualGraphView;
      const active = (view === 'dual' && state.showDualGraphCanvas)
        || (view === 'rs' && state.showRiemannSurfaceCanvas)
        || (view === 'algebraic' && state.showAlgebraicCurveCanvas);
      button.classList.toggle('active', !!active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function renderVisibleDualGraphVisualizations(graphData) {
    if (state.showDualGraphCanvas) renderDualGraphVisualization(graphData);
    if (state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(graphData);
    if (state.showAlgebraicCurveCanvas) renderAlgebraicCurveVisualization(graphData);
  }

  function setDualGraphLayoutMethod(method) {
    const nextMethod = normalizeDualGraphLayoutMethod(method);
    if (nextMethod === state.dualGraphLayoutMethod) {
      syncDualGraphLayoutControls();
      return;
    }

    state.dualGraphLayoutMethod = nextMethod;
    state.dualGraphAnimating = false;
    state.dualGraphDragging = null;
    state.dualGraphLayout = null;
    syncDualGraphLayoutControls();
    if (state.dualGraphData && isDualGraphVisualizationVisible()) {
      runSelectedDualGraphLayout();
    }
  }

  function runSelectedDualGraphLayout() {
    if (!state.dualGraphData) return;

    if (state.dualGraphLayoutMethod === 'force') {
      ensureDualGraphLayout(state.dualGraphData);
      state.dualGraphAnimating = !state.dualGraphAnimating;
      syncDualGraphLayoutControls();
      if (state.dualGraphAnimating) animateDualGraphLayout();
      return;
    }

    state.dualGraphAnimating = false;
    const size = dualGraphLayoutSize();
    state.dualGraphLayout = calculateGraphLayout(state.dualGraphData, size.width, size.height, state.dualGraphLayoutMethod);
    syncDualGraphLayoutControls();
    renderVisibleDualGraphVisualizations(state.dualGraphData);
  }

  function syncDualGraphLayoutControls() {
    if (refs.dualGraphLayoutMethod) refs.dualGraphLayoutMethod.value = state.dualGraphLayoutMethod;
    if (refs.computeLayout) {
      refs.computeLayout.textContent = state.dualGraphLayoutMethod === 'force' && state.dualGraphAnimating
        ? 'Stop'
        : 'Compute layout';
    }
  }

  function layoutNow() {
    return (typeof performance !== 'undefined' && typeof performance.now === 'function')
      ? performance.now()
      : Date.now();
  }

  function isDualGraphVisualizationVisible() {
    return state.showDualGraphCanvas || state.showRiemannSurfaceCanvas || state.showAlgebraicCurveCanvas;
  }

  function ensureDualGraphLayout(graphData) {
    if (state.dualGraphLayout) return state.dualGraphLayout;
    const size = dualGraphLayoutSize();
    state.dualGraphLayout = calculateGraphLayout(graphData, size.width, size.height, state.dualGraphLayoutMethod);
    syncDualGraphLayoutControls();
    return state.dualGraphLayout;
  }

  function curveGraphLayout(graphData) {
    const layout=ensureDualGraphLayout(graphData);
    if (!state.graphOptions?.metric || layout.method!=='force') return layout;
    return layout.unweighted??=calculateGraphLayout(graphData,layout.width,layout.height,'force',false,null);
  }

  function dualGraphLayoutSize() {
    const canvas = refs.dualGraphCanvas;
    if (!canvas) return { width: 300, height: 300 };
    const rect = canvas.getBoundingClientRect();
    const width = Math.round(rect.width) || state.dualGraphLayout?.width || 300;
    const height = Math.round(rect.height) || state.dualGraphLayout?.height || 300;
    return { width, height };
  }

  function collectDualGraphData(report, options = {}) {
    if (options.standardGraph) return dualGraphDataFromStandardGraph(options.standardGraph, options);
    if (isDualGraph() && state.standardDualGraphInput && (!report || report.active === 0)) {
      return dualGraphDataFromStandardGraph(state.standardDualGraphInput, options);
    }
    const topology = collectDualGraphTopologyFromCanvas(report, options);
    if (!topology.isValid) return topology;
    const standardGraph = standardDualGraphFromCanvasTopology(topology);
    return dualGraphDataFromStandardGraph(standardGraph, { source: topology });
  }

  function collectDualGraphTopologyFromCanvas(report, options = {}) {
    const requireSingleComponent = options.requireSingleComponent !== false;
    // Check prerequisites: exactly one component and at least one vertex
    if (requireSingleComponent && report.components !== 1) {
      return { isValid: false, reason: 'Requires exactly one component' };
    }

    const lattice = getLattice();
    const vertices = [];
    const edges = [];
    const legs = [];

    // Collect vertices
    for (let index = 0; index < state.tiles.length; index += 1) {
      if (tileExists(index) && isVertexTileValue(state.tiles[index])) {
        const row = Math.floor(index / state.cols);
        const col = index % state.cols;
        vertices.push({ index, row, col });
      }
    }

    if (vertices.length === 0) {
      return { isValid: false, reason: 'Requires at least one vertex' };
    }

    // Track which vertex spokes have been processed
    const markedSpokes = new Set();

    // Process each vertex and its spokes
    for (let vi = 0; vi < vertices.length; vi += 1) {
      const vertex = vertices[vi];
      const vertexTile = normalizeVertexTile(state.tiles[vertex.index]);

      vertexTile.forEach((startDir) => {
        const spokeKey = `${vertex.index}:${startDir}`;
        if (markedSpokes.has(spokeKey)) return; // Already processed

        // Mark this spoke as processed
        markedSpokes.add(spokeKey);

        // Trace the arc from this vertex spoke
        const path = [{ index: vertex.index, dir: startDir }];
        let current = { index: vertex.index, dir: startDir };

        while (true) {
          const next = connectedSurfaceNeighbor(current.index, current.dir, lattice);

          if (!next) {
            // Open end - this is a leg
            legs.push({
              vertex: vertex.index,
              spoke: startDir,
              label: halfEdgeDecorationValue(`${vertex.index}:${startDir}`),
              path: path.slice()
            });
            break;
          }

          const nextIndex = next.index;
          const opposite = next.dir;

          if (isVertexTileValue(state.tiles[nextIndex])) {
            // Only a matching spoke on the target vertex closes a dual graph edge.
            if (vertexTileHasSpoke(nextIndex, opposite)) {
              const endSpokeKey = `${nextIndex}:${opposite}`;
              markedSpokes.add(endSpokeKey); // Mark the other end too

              edges.push({
                from: vertex.index,
                to: nextIndex,
                fromSpoke: startDir,
                toSpoke: opposite,
                path: path.slice()
              });
            } else {
              legs.push({
                vertex: vertex.index,
                spoke: startDir,
                label: halfEdgeDecorationValue(`${vertex.index}:${startDir}`),
                path: path.concat({ index: nextIndex, dir: opposite })
              });
            }
            break;
          }

          // Continue tracing through the tile
          const tile = normalizeTile(state.tiles[nextIndex]);
          let nextDir = null;
          for (const pair of tile) {
            if (pair[0] === opposite) {
              nextDir = pair[1];
              break;
            }
            if (pair[1] === opposite) {
              nextDir = pair[0];
              break;
            }
          }

          if (nextDir == null) {
            // Dead end - this is a leg
            legs.push({
              vertex: vertex.index,
              spoke: startDir,
              label: halfEdgeDecorationValue(`${vertex.index}:${startDir}`),
              path: path.slice()
            });
            break;
          }

          current = { index: nextIndex, dir: nextDir };
          path.push(current);
        }
      });
    }

    return { isValid: true, vertices, edges, legs };
  }

  function standardDualGraphFromCanvasTopology(topology) {
    const vertexIdBySource = new Map();
    const sourceByVertexId = new Map();
    const genera = topology.vertices.map((vertex, vertexIndex) => {
      vertexIdBySource.set(vertex.index, vertexIndex);
      sourceByVertexId.set(vertexIndex, vertex);
      return vertexDecorationValue(vertex.index);
    });
    const legs = genera.map(() => []);
    const edges = [];
    const decorations = {};
    const halfEdgeMeta = {};
    let nextHalfEdge = 1;

    const addHalfEdge = (vertexIndex, meta, decoration = '') => {
      const halfEdge = nextHalfEdge;
      nextHalfEdge += 1;
      legs[vertexIndex].push(halfEdge);
      halfEdgeMeta[halfEdge] = { ...meta, vertex: vertexIndex, halfEdge };
      const label = normalizeHalfEdgeDecoration(decoration);
      if (label) decorations[halfEdge] = label;
      return halfEdge;
    };

    topology.edges.forEach((edge, edgeIndex) => {
      const from = vertexIdBySource.get(edge.from);
      const to = vertexIdBySource.get(edge.to);
      if (from == null || to == null) return;
      const fromHalfEdge = addHalfEdge(from, {
        kind: 'edge',
        edgeIndex,
        branch: 'from',
        sourceVertex: edge.from,
        spoke: edge.fromSpoke,
        key: `${edge.from}:${edge.fromSpoke}`,
        path: cloneDualGraphPath(edge.path)
      });
      const toHalfEdge = addHalfEdge(to, {
        kind: 'edge',
        edgeIndex,
        branch: 'to',
        sourceVertex: edge.to,
        spoke: edge.toSpoke,
        key: `${edge.to}:${edge.toSpoke}`,
        path: cloneDualGraphPath(edge.path)
      });
      edges.push([fromHalfEdge, toHalfEdge]);
    });

    topology.legs.forEach((leg, legIndex) => {
      const vertex = vertexIdBySource.get(leg.vertex);
      if (vertex == null) return;
      addHalfEdge(vertex, {
        kind: 'leg',
        legIndex,
        sourceVertex: leg.vertex,
        spoke: leg.spoke,
        key: halfEdgeDecorationKey(leg),
        path: cloneDualGraphPath(leg.path)
      }, leg.label);
    });

    return {
      genera,
      legs,
      edges,
      decorations,
      meta: {
        source: 'mosaic-canvas',
        vertices: Array.from(sourceByVertexId.entries()).map(([index, vertex]) => ({
          index,
          sourceIndex: vertex.index,
          row: vertex.row,
          col: vertex.col,
          spokes: normalizeVertexTile(state.tiles[vertex.index])
        })),
        halfEdges: halfEdgeMeta
      }
    };
  }

  function dualGraphDataFromStandardGraph(input, options = {}) {
    const normalized = normalizeStandardDualGraphInput(input);
    if (!normalized.isValid) return normalized;

    const meta = normalized.meta || {};
    const vertexMeta = new Map();
    if (Array.isArray(meta.vertices)) {
      meta.vertices.forEach((vertex) => {
        if (!vertex || !Number.isInteger(Number(vertex.index))) return;
        vertexMeta.set(Number(vertex.index), vertex);
      });
    }
    const halfEdgeMeta = meta.halfEdges && typeof meta.halfEdges === 'object' ? meta.halfEdges : {};
    const source = options.source && options.source.isValid ? options.source : null;
    const sourceVertices = source
      ? new Map(source.vertices.map((vertex, vertexIndex) => [vertexIndex, vertex]))
      : new Map();

    const vertices = normalized.genera.map((genus, index) => {
      const fromMeta = vertexMeta.get(index) || {};
      const fromSource = sourceVertices.get(index) || {};
      return {
        index,
        genus,
        row: Number.isInteger(Number(fromMeta.row)) ? Number(fromMeta.row) : fromSource.row,
        col: Number.isInteger(Number(fromMeta.col)) ? Number(fromMeta.col) : fromSource.col,
        sourceIndex: Number.isInteger(Number(fromMeta.sourceIndex)) ? Number(fromMeta.sourceIndex) : fromSource.index,
        spokes: Array.isArray(fromMeta.spokes) ? fromMeta.spokes.slice() : []
      };
    });

    const halfEdgeVertex = new Map();
    normalized.legs.forEach((halfEdges, vertex) => {
      halfEdges.forEach((halfEdge) => {
        halfEdgeVertex.set(halfEdge, vertex);
      });
    });

    const pairedHalfEdges = new Set();
    const edges = normalized.edges.map((pair, edgeIndex) => {
      const fromHalfEdge = pair[0];
      const toHalfEdge = pair[1];
      pairedHalfEdges.add(fromHalfEdge);
      pairedHalfEdges.add(toHalfEdge);
      const fromMeta = halfEdgeMeta[fromHalfEdge] || {};
      const toMeta = halfEdgeMeta[toHalfEdge] || {};
      return {
        from: halfEdgeVertex.get(fromHalfEdge),
        to: halfEdgeVertex.get(toHalfEdge),
        fromHalfEdge,
        toHalfEdge,
        fromSpoke: Number.isInteger(Number(fromMeta.spoke)) ? Number(fromMeta.spoke) : null,
        toSpoke: Number.isInteger(Number(toMeta.spoke)) ? Number(toMeta.spoke) : null,
        path: cloneDualGraphPath(fromMeta.path || toMeta.path || []),
        halfEdges: [fromHalfEdge, toHalfEdge]
      };
    });

    const decorationLabels = normalized.decorations || {};
    const externalLegs = [];
    normalized.legs.forEach((halfEdges, vertex) => {
      halfEdges.forEach((halfEdge) => {
        if (pairedHalfEdges.has(halfEdge)) return;
        const metaEntry = halfEdgeMeta[halfEdge] || {};
        const key = metaEntry.key || `${vertex}:${halfEdge}`;
        externalLegs.push({
          vertex,
          halfEdge,
          key,
          spoke: Number.isInteger(Number(metaEntry.spoke)) ? Number(metaEntry.spoke) : null,
          label: normalizeHalfEdgeDecoration(decorationLabels[halfEdge]),
          path: cloneDualGraphPath(metaEntry.path || [])
        });
      });
    });

    return {
      isValid: true,
      vertices,
      edges,
      legs: externalLegs,
      standardGraph: standardDualGraphPlain(normalized),
      standardDecorations: { ...normalized.decorations },
      standardText: formatStandardDualGraphText(normalized)
    };
  }

  function normalizeStandardDualGraphInput(input) {
    if (Array.isArray(input)) {
      input = {
        genera: input[0],
        legs: input[1],
        edges: input[2],
        decorations: input[3] || {}
      };
    }
    const graph = input && input.graph && typeof input.graph === 'object' && !Array.isArray(input.graph)
      ? input.graph
      : input;
    if (!graph || typeof graph !== 'object') {
      return { isValid: false, reason: 'graph standard input required' };
    }

    const generaInput = Array.isArray(graph.genera) ? graph.genera : graph.vertices;
    const legsInput = Array.isArray(graph.legs) ? graph.legs : graph.halfEdges;
    const edgesInput = Array.isArray(graph.edges) ? graph.edges : [];
    if (!Array.isArray(generaInput) || !Array.isArray(legsInput)) {
      return { isValid: false, reason: 'graph requires genera and legs lists' };
    }
    if (generaInput.length !== legsInput.length) {
      return { isValid: false, reason: 'genera and legs lists must have the same length' };
    }

    const genera = generaInput.map((value) => normalizeVertexDecoration(value));
    const seenHalfEdges = new Set();
    const legs = legsInput.map((entries) => {
      const list = Array.isArray(entries) ? entries : [];
      return list.map((value) => {
        const halfEdge = Number(value);
        if (!Number.isInteger(halfEdge)) return null;
        if (seenHalfEdges.has(halfEdge)) return null;
        seenHalfEdges.add(halfEdge);
        return halfEdge;
      }).filter((value) => value != null);
    });
    const lostHalfEdges = legsInput.some((entries, index) => (
      Array.isArray(entries) && entries.length !== legs[index].length
    ));
    if (lostHalfEdges) return { isValid: false, reason: 'half-edge labels must be unique integers' };

    const edges = [];
    const pairedHalfEdges = new Set();
    for (const entry of edgesInput) {
      const pair = Array.isArray(entry) ? entry : [];
      if (pair.length !== 2) return { isValid: false, reason: 'each edge must pair exactly two half-edges' };
      const left = Number(pair[0]);
      const right = Number(pair[1]);
      if (!Number.isInteger(left) || !Number.isInteger(right)) {
        return { isValid: false, reason: 'edge half-edge labels must be integers' };
      }
      if (!seenHalfEdges.has(left) || !seenHalfEdges.has(right)) {
        return { isValid: false, reason: 'edges must use half-edges from the legs lists' };
      }
      if (pairedHalfEdges.has(left) || pairedHalfEdges.has(right)) {
        return { isValid: false, reason: 'a half-edge can appear in at most one edge pair' };
      }
      pairedHalfEdges.add(left);
      pairedHalfEdges.add(right);
      edges.push([left, right]);
    }

    const decorationsInput = input.decorations || graph.decorations || input.labels || graph.labels || {};
    const decorations = {};
    if (decorationsInput && typeof decorationsInput === 'object') {
      Object.entries(decorationsInput).forEach(([key, value]) => {
        const halfEdge = Number(key);
        const label = normalizeHalfEdgeDecoration(value);
        if (Number.isInteger(halfEdge) && seenHalfEdges.has(halfEdge) && label) decorations[halfEdge] = label;
      });
    }

    return {
      isValid: true,
      genera,
      legs,
      edges,
      decorations,
      meta: input.meta || graph.meta || null
    };
  }

  function standardDualGraphPlain(graph) {
    return {
      genera: graph.genera.map((value) => Number(value) || 0),
      legs: graph.legs.map((entries) => entries.slice()),
      edges: graph.edges.map((pair) => pair.slice(0, 2))
    };
  }

  function cloneDualGraphPath(path) {
    return Array.isArray(path)
      ? path.map((step) => ({ ...step }))
      : [];
  }

  function formatStandardDualGraphText(graph) {
    const plain = standardDualGraphPlain(graph);
    return `Graph : ${formatNumberList(plain.genera)} ${formatNestedNumberList(plain.legs)} ${formatEdgePairList(plain.edges)}`;
  }

  function formatNumberList(values) {
    return `[${values.join(', ')}]`;
  }

  function formatNestedNumberList(lists) {
    return `[${lists.map(formatNumberList).join(', ')}]`;
  }

  function formatEdgePairList(edges) {
    return `[${edges.map((edge) => `(${edge[0]}, ${edge[1]})`).join(', ')}]`;
  }

  function dualGraphInvariants(graphData) {
    const vertices = graphData.vertices.length;
    const edges = graphData.edges.length;
    const halfEdges = graphData.legs.length;
    const components = countDualGraphComponents(graphData);
    const valences = dualGraphVertexValences(graphData);
    const cycleRank = Math.max(0, edges - vertices + components);
    const vertexDetails = graphData.vertices.map((vertex) => {
      const genus = Number.isInteger(Number(vertex.genus)) ? Number(vertex.genus) : 0;
      const valence = valences.get(vertex.index) || 0;
      return {
        index: vertex.index,
        row: vertex.row,
        col: vertex.col,
        genus,
        valence,
        stability: (2 * genus) - 2 + valence,
        stackDimension: (3 * genus) - 3 + valence
      };
    });
    const vertexGenus = vertexDetails.reduce((total, vertex) => total + vertex.genus, 0);
    const firstBetti = cycleRank + vertexGenus;
    const genus = vertexGenus + cycleRank;
    const eulerCharacteristic = (2 * components) - (2 * genus) - halfEdges;
    const unstableVertices = vertexDetails.filter((vertex) => vertex.stability <= 0);
    const stackStratumDimension = vertexDetails.reduce((total, vertex) => (
      total + vertex.stackDimension
    ), 0);

    return {
      vertices,
      edges,
      halfEdges,
      components,
      cycleRank,
      vertexGenus,
      vertexDetails,
      firstBetti,
      genus,
      eulerCharacteristic,
      isStable: unstableVertices.length === 0,
      unstableVertices,
      stackStratumDimension
    };
  }

  function formatDualGraphInvariants(graphData) {
    const inv = dualGraphInvariants(graphData);
    const stableLabel = inv.isStable ? 'yes' : 'no';
    const stableTitle = inv.isStable
      ? 'Every vertex satisfies 2g(v) - 2 + n(v) > 0'
      : `Unstable vertices: ${inv.unstableVertices.map(formatDualGraphVertexLabel).join(', ')}`;
    return `<dl class="slice-invariant-list">
      <dt>g</dt><dd>${inv.genus}</dd>
      <dt>n</dt><dd>${inv.halfEdges}</dd>
      <dt>b<sub>1</sub></dt><dd>${inv.firstBetti}</dd>
      <dt title="Every vertex satisfies 2g(v) - 2 + n(v) > 0">stable</dt><dd title="${stableTitle}">${stableLabel}</dd>
      <dt title="Stack stratum dimension: sum_v (3g(v) - 3 + n(v))">dim</dt><dd>${inv.stackStratumDimension}</dd>
    </dl>`;
  }

  function formatDualGraphVertexLabel(vertex) {
    if (Number.isInteger(Number(vertex.row)) && Number.isInteger(Number(vertex.col))) {
      return `r${Number(vertex.row) + 1}c${Number(vertex.col) + 1}`;
    }
    return `v${vertex.index}`;
  }

  function syncDualGraphInvariantVisibility() {
    const expanded = state.dualGraphInvariantsExpanded;
    if (refs.dualGraphInvariantPanel) refs.dualGraphInvariantPanel.hidden = !expanded;
    if (refs.dualGraphInvariantToggle) {
      refs.dualGraphInvariantToggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      refs.dualGraphInvariantToggle.setAttribute('title', expanded ? 'hide invariants' : 'show invariants');
      refs.dualGraphInvariantToggle.setAttribute('aria-label', expanded ? 'hide invariants' : 'show invariants');
      refs.dualGraphInvariantToggle.innerHTML = expanded ? '&#9662;' : '&#9656;';
    }
  }

  function syncDualGraphDegenerationControls(graphData) {
    if (!refs.computeDegenerations || !refs.dualGraphDegenerationsStatus) return;
    const inv = graphData && graphData.isValid ? dualGraphInvariants(graphData) : null;
    refs.computeDegenerations.disabled = !(inv && inv.isStable);
    if (refs.exportDegenerations) refs.exportDegenerations.disabled = !state.dualGraphDegenerations.length;
    if (refs.emphasizeDegenerations) refs.emphasizeDegenerations.disabled = !state.dualGraphDegenerations.length;
    if (refs.dualGraphDegenerationInitialLayout) refs.dualGraphDegenerationInitialLayout.disabled = !(inv && inv.isStable);
    if (refs.dualGraphDegenerationForce) refs.dualGraphDegenerationForce.disabled = !(inv && inv.isStable);
    syncDualGraphDegenerationEmphasisControls();
    syncDualGraphDegenerationWidePlacement();
    const count = state.dualGraphDegenerations.length;
    refs.dualGraphDegenerationsStatus.textContent = !inv?.isStable ? 'This graph is not stable.'
      : count ? `${count} graph${count === 1 ? '' : 's'} of dimension ${inv.stackStratumDimension - 1}`
      : 'Dimension 0: no further degeneration.';
  }

  function clearDualGraphDegenerationChart() {
    clearDualGraphDegenerationHoverTimer();
    clearDualGraphDegenerationAnimations();
    state.dualGraphDegenerations = [];
    state.selectedDegeneration = null;
    state.dualGraphDegenerationLayouts = new Map();
    state.dualGraphDegenerationCurrentLayouts = new Map();
    state.dualGraphDegenerationSourceKey = '';
    if (refs.dualGraphDegenerationsGrid) refs.dualGraphDegenerationsGrid.textContent = '';
    if (refs.dualGraphDegenerationsStatus) refs.dualGraphDegenerationsStatus.textContent = 'stable graph required';
    if (refs.exportDegenerations) refs.exportDegenerations.disabled = true;
    if (refs.emphasizeDegenerations) refs.emphasizeDegenerations.disabled = true;
    if (refs.dualGraphDegenerationInitialLayout) refs.dualGraphDegenerationInitialLayout.disabled = true;
    if (refs.dualGraphDegenerationForce) refs.dualGraphDegenerationForce.disabled = true;
    syncDualGraphDegenerationEmphasisControls();
  }

  function computeAndRenderDualGraphDegenerations() {
    if (!state.dualGraphData || !state.dualGraphData.isValid) return;
    const inv = dualGraphInvariants(state.dualGraphData);
    if (!inv.isStable) {
      clearDualGraphDegenerationChart();
      syncDualGraphDegenerationControls(state.dualGraphData);
      return;
    }
    const sourceKey = dualGraphDegenerationSourceKey(state.dualGraphData);
    state.dualGraphDegenerationSourceKey = sourceKey;
    state.dualGraphDegenerations = enumerateDualGraphDivisorDegenerations(state.dualGraphData);
    state.dualGraphDegenerationLayouts = new Map();
    state.dualGraphDegenerationCurrentLayouts = new Map();
    renderDualGraphDegenerationChart({ runInitialForce: true });
    syncDualGraphDegenerationControls(state.dualGraphData);
  }

  function syncDualGraphDegenerationEmphasisControls() {
    if (refs.emphasizeDegenerations) {
      refs.emphasizeDegenerations.checked = !!state.emphasizeDegenerations;
      refs.emphasizeDegenerations.disabled = !state.dualGraphDegenerations.length;
    }
  }

  function exportDualGraphDegenerations() {
    const report = analyze();
    const payload = buildDualGraphDegenerationsExport(report);
    refs.exportOut.value = formatConciseDualGraphPayload(payload);
    if (refs.exportCard) {
      if (window.CalculatorCards) window.CalculatorCards.openCard(refs.exportCard);
      else refs.exportCard.classList.remove('collapsed');
    }
    if (refs.exportOut) {
      refs.exportOut.focus();
      refs.exportOut.select();
    }
    if (refs.statusLine) {
      refs.statusLine.textContent = isSuccessfulConciseDualGraphExport(payload)
        ? 'boundary divisor export ready'
        : (payload.reason || 'boundary divisor export unavailable');
    }
  }

  function isSuccessfulConciseDualGraphExport(payload) {
    return typeof payload === 'string'
      || Array.isArray(payload)
      || !!(payload && Array.isArray(payload.divisors) && !payload.reason);
  }

  function buildDualGraphDegenerationsExport(report) {
    const graphData = state.dualGraphData && state.dualGraphData.isValid
      ? state.dualGraphData
      : collectDualGraphData(report);
    if (!graphData.isValid) {
      return {
        reason: graphData.reason || 'graph unavailable',
        divisors: []
      };
    }
    const inv = dualGraphInvariants(graphData);
    if (!inv.isStable) {
      return {
        reason: 'source dual graph is not stable',
        source: conciseStandardDualGraphExport(graphData),
        divisors: []
      };
    }
    const currentSourceKey = dualGraphDegenerationSourceKey(graphData);
    const divisors = state.dualGraphDegenerationSourceKey === currentSourceKey && state.dualGraphDegenerations.length
      ? state.dualGraphDegenerations
      : enumerateDualGraphDivisorDegenerations(graphData);
    return conciseDualGraphDivisorExport(divisors);
  }

  function conciseDualGraphDivisorExport(divisors) {
    const decorations = divisors[0]?.graphData.standardDecorations || {};
    const entries = divisors.map(({ graphData, multiplicity }) => ({
      graph: formatStandardDualGraphText(standardDualGraphFromGraphData(graphData)), multiplicity
    }));
    return Object.keys(decorations).length ? { decorations, divisors: entries } : entries;
  }

  function setDualGraphDegenerationsWide(enabled) {
    const canUseWide = isDualGraph() && window.matchMedia('(min-width: 960px)').matches;
    state.dualGraphDegenerationsWide = !!enabled && canUseWide;
    syncDualGraphDegenerationWidePlacement();
  }

  function syncDualGraphDegenerationWidePlacement() {
    const card = refs.dualGraphDegenerationsCard;
    const sideHost = refs.dualGraphDegenerationsSideHost;
    const wideHost = refs.dualGraphDegenerationsWideHost;
    if (!card || !sideHost || !wideHost) return;
    const canUseWide = isDualGraph() && window.matchMedia('(min-width: 960px)').matches;
    if (!canUseWide) state.dualGraphDegenerationsWide = false;
    if (window.CalculatorCards) {
      state.dualGraphDegenerationsWide = window.CalculatorCards.setWide(card, state.dualGraphDegenerationsWide, { notify: false });
    } else {
      const target = state.dualGraphDegenerationsWide ? wideHost : sideHost;
      if (card.parentElement !== target) target.appendChild(card);
      card.classList.toggle('wide', state.dualGraphDegenerationsWide);
      wideHost.hidden = !state.dualGraphDegenerationsWide;
    }
    // The side host is itself a flex child.  When its card is hidden or has
    // been moved to the wide host, hiding the empty host prevents it from
    // creating an extra pair of sidebar gaps before Display Options.
    sideHost.hidden = !isDualGraph() || card.parentElement !== sideHost;
    if (refs.toggleDegenerationsWide) {
      refs.toggleDegenerationsWide.textContent = state.dualGraphDegenerationsWide ? 'side' : 'wide';
      refs.toggleDegenerationsWide.setAttribute('aria-pressed', state.dualGraphDegenerationsWide ? 'true' : 'false');
      refs.toggleDegenerationsWide.disabled = !canUseWide;
    }
  }

  function renderDualGraphDegenerationChart(options = {}) {
    const grid = refs.dualGraphDegenerationsGrid;
    if (!grid) return;
    clearDualGraphDegenerationHoverTimer();
    clearDualGraphDegenerationAnimations();
    state.dualGraphDegenerationCurrentLayouts = new Map();
    grid.textContent = '';
    state.dualGraphDegenerations.forEach((degeneration, index) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'dual-graph-degeneration-tile';
      tile.dataset.degenerationIndex = String(index);
      tile.setAttribute('aria-label', 'Graph ' + (index + 1));
      tile.setAttribute('aria-pressed', String(state.selectedDegeneration === degeneration));
      tile.append(document.createElement('canvas'));
      const m = degeneration.multiplicity;
      if (m > 1) {
        const caption = document.createElement('span');
        caption.className = 'dual-graph-degeneration-caption';
        caption.textContent = '×' + m;
        tile.title = `${m} edges contract to ${state.graphName}: its closure has ${m} branches here.`;
        tile.append(caption);
      }
      tile.addEventListener('mouseenter', () => scheduleDualGraphDegenerationForce(index, true));
      tile.addEventListener('mouseleave', () => stopDualGraphDegenerationForce(index));
      tile.addEventListener('click', () => {
        if (state.selectedDegeneration === degeneration) return;
        grid.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        tile.setAttribute('aria-pressed', 'true');
        state.selectedDegeneration = degeneration;
        state.syncBoundaryAction?.();
      });
      tile.addEventListener('dblclick', () => state.openBoundaryGraph?.(degeneration.graphData));
      grid.appendChild(tile);
      state.dualGraphDegenerationCurrentLayouts.set(degeneration.id, initialDegenerationLayout(degeneration));
    });
    repaintDualGraphDegenerationCanvases();
    if (state.dualGraphDegenerationForceEnabled && options.runInitialForce) {
      window.setTimeout(runInitialDualGraphDegenerationForce, 0);
    }
  }

  function contractionMultiplicity(graph, source) {
    return graph.edges.filter((_, i) => stableGraphIsomorphismCount(source, contractStableGraphEdge(graph, i)) > 0).length;
  }

  function contractStableGraphEdge(graphData, edgeIndex) {
    const edge = graphData && graphData.edges && graphData.edges[edgeIndex];
    if (!edge) return null;
    if (edge.from === edge.to) {
      return {
        vertices: graphData.vertices.map((vertex) => ({
          ...vertex,
          genus: vertex.index === edge.from ? stableGraphVertexGenus(vertex) + 1 : stableGraphVertexGenus(vertex)
        })),
        edges: graphData.edges
          .filter((_, index) => index !== edgeIndex)
          .map((item) => ({ ...item })),
        legs: graphData.legs.map((leg) => ({ ...leg }))
      };
    }

    const keep = edge.from;
    const drop = edge.to;
    const dropVertex = graphData.vertices.find((vertex) => vertex.index === drop);
    const dropGenus = dropVertex ? stableGraphVertexGenus(dropVertex) : 0;
    const moveVertex = (vertexIndex) => vertexIndex === drop ? keep : vertexIndex;
    return {
      vertices: graphData.vertices
        .filter((vertex) => vertex.index !== drop)
        .map((vertex) => ({
          ...vertex,
          genus: vertex.index === keep ? stableGraphVertexGenus(vertex) + dropGenus : stableGraphVertexGenus(vertex)
        })),
      edges: graphData.edges
        .filter((_, index) => index !== edgeIndex)
        .map((item) => ({
          ...item,
          from: moveVertex(item.from),
          to: moveVertex(item.to)
        })),
      legs: graphData.legs.map((leg) => ({
        ...leg,
        vertex: moveVertex(leg.vertex)
      }))
    };
  }

  function stableGraphIsomorphismCount(sourceGraph, targetGraph) {
    if (!stableGraphSameSize(sourceGraph, targetGraph)) return 0;
    const sourceVertices = sourceGraph.vertices || [];
    const targetVertices = targetGraph.vertices || [];
    const sourceLegs = stableGraphExternalLegsByVertex(sourceGraph);
    const targetLegs = stableGraphExternalLegsByVertex(targetGraph);
    const candidates = new Map();

    sourceVertices.forEach((sourceVertex) => {
      const sourceSignature = stableGraphVertexSignature(sourceVertex, sourceLegs);
      let options = targetVertices
        .filter((targetVertex) => stableGraphVertexSignature(targetVertex, targetLegs) === sourceSignature)
        .map((targetVertex) => targetVertex.index);
      candidates.set(sourceVertex.index, options);
    });
    if (Array.from(candidates.values()).some((list) => !list.length)) return 0;

    const targetEdgeCounts = stableGraphVertexPairCounts(targetGraph);
    const order = sourceVertices
      .map((vertex) => vertex.index)
      .sort((left, right) => {
        const diff = (candidates.get(left) || []).length - (candidates.get(right) || []).length;
        return diff || String(left).localeCompare(String(right));
      });
    const assigned = new Map();
    const usedTargets = new Set();

    const search = (position) => {
      if (position >= order.length) {
        return stableGraphEdgeMappingMultiplicity(sourceGraph, targetGraph, assigned);
      }
      let total = 0;
      const sourceIndex = order[position];
      for (const targetIndex of candidates.get(sourceIndex) || []) {
        if (usedTargets.has(targetIndex)) continue;
        assigned.set(sourceIndex, targetIndex);
        usedTargets.add(targetIndex);
        if (stableGraphPartialEdgeMappingFeasible(sourceGraph, assigned, targetEdgeCounts)) {
          total += search(position + 1);
        }
        assigned.delete(sourceIndex);
        usedTargets.delete(targetIndex);
      }
      return total;
    };

    return search(0);
  }

  function stableGraphSameSize(left, right) {
    return !!(left && right)
      && (left.vertices || []).length === (right.vertices || []).length
      && (left.edges || []).length === (right.edges || []).length
      && (left.legs || []).length === (right.legs || []).length;
  }

  function stableGraphExternalLegsByVertex(graphData) {
    const byVertex = new Map((graphData.vertices || []).map((vertex) => [vertex.index, []]));
    (graphData.legs || []).forEach((leg, legIndex) => {
      if (!byVertex.has(leg.vertex)) byVertex.set(leg.vertex, []);
      byVertex.get(leg.vertex).push(stableGraphExternalLegIdentity(leg, legIndex));
    });
    byVertex.forEach((legs) => legs.sort());
    return byVertex;
  }

  function stableGraphExternalLegIdentity(leg, legIndex) {
    const halfEdge = leg && leg.halfEdge;
    if (halfEdge !== null && halfEdge !== undefined && Number.isInteger(Number(halfEdge))) {
      return `h${Number(halfEdge)}`;
    }
    const key = leg && leg.key ? String(leg.key) : '';
    if (key) return `k${key}`;
    const label = leg && leg.label ? String(leg.label) : '';
    if (label) return `label:${label}`;
    return `leg${legIndex}`;
  }

  function stableGraphVertexSignature(vertex, externalLegsByVertex) {
    const legs = externalLegsByVertex.get(vertex.index) || [];
    return `g${stableGraphVertexGenus(vertex)}|legs:${legs.join(',')}`;
  }

  function stableGraphVertexGenus(vertex) {
    return Number.isInteger(Number(vertex && vertex.genus)) ? Number(vertex.genus) : 0;
  }

  function stableGraphVertexPairCounts(graphData) {
    const counts = new Map();
    (graphData.edges || []).forEach((edge) => {
      const key = stableGraphVertexPairKey(edge.from, edge.to);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return counts;
  }

  function stableGraphVertexPairKey(left, right) {
    const values = [String(left), String(right)].sort();
    return `${values[0]}:${values[1]}`;
  }

  function stableGraphPartialEdgeMappingFeasible(sourceGraph, vertexMap, targetEdgeCounts) {
    const mappedCounts = new Map();
    for (const edge of sourceGraph.edges || []) {
      if (!vertexMap.has(edge.from) || !vertexMap.has(edge.to)) continue;
      const key = stableGraphVertexPairKey(vertexMap.get(edge.from), vertexMap.get(edge.to));
      const nextCount = (mappedCounts.get(key) || 0) + 1;
      if (nextCount > (targetEdgeCounts.get(key) || 0)) return false;
      mappedCounts.set(key, nextCount);
    }
    return true;
  }

  function stableGraphEdgeMappingMultiplicity(sourceGraph, targetGraph, vertexMap) {
    const targetCounts = stableGraphVertexPairCounts(targetGraph);
    const sourceGroups = stableGraphEdgeGroups(sourceGraph);
    let total = 1;

    for (const group of sourceGroups.values()) {
      const targetKey = stableGraphVertexPairKey(vertexMap.get(group.left), vertexMap.get(group.right));
      const targetCount = targetCounts.get(targetKey) || 0;
      if (targetCount !== group.count) return 0;
      total *= factorialNumber(group.count);
      if (group.left === group.right) total *= 2 ** group.count;
    }
    return total;
  }

  function stableGraphEdgeGroups(graphData) {
    const groups = new Map();
    (graphData.edges || []).forEach((edge) => {
      const key = stableGraphVertexPairKey(edge.from, edge.to);
      if (!groups.has(key)) {
        groups.set(key, {
          left: edge.from,
          right: edge.to,
          count: 0
        });
      }
      groups.get(key).count += 1;
    });
    return groups;
  }

  function factorialNumber(value) {
    let result = 1;
    for (let factor = 2; factor <= value; factor += 1) result *= factor;
    return result;
  }

  function scheduleDualGraphDegenerationForce(index, hover = false) {
    clearDualGraphDegenerationHoverTimer();
    state.dualGraphDegenerationHoverTimer = window.setTimeout(() => {
      state.dualGraphDegenerationHoverTimer = null;
      promoteDualGraphDegenerationLayout(index, { hover });
    }, 1000);
  }

  function runInitialDualGraphDegenerationForce() {
    if (!state.dualGraphDegenerationForceEnabled || !refs.dualGraphDegenerationsGrid) return;
    const count = Math.min(DEGENERATION_FORCE_LIMIT, state.dualGraphDegenerations.length);
    for (let index = 0; index < count; index += 1) {
      promoteDualGraphDegenerationLayout(index, {
        timed: true,
        duration: DEGENERATION_FORCE_DURATION_MS,
        fromInitial: true
      });
    }
  }

  function clearDualGraphDegenerationHoverTimer() {
    if (state.dualGraphDegenerationHoverTimer !== null) {
      window.clearTimeout(state.dualGraphDegenerationHoverTimer);
      state.dualGraphDegenerationHoverTimer = null;
    }
  }

  function promoteDualGraphDegenerationLayout(index, options = {}) {
    const degeneration = state.dualGraphDegenerations[index];
    if (!degeneration || !refs.dualGraphDegenerationsGrid) return;
    const tile = refs.dualGraphDegenerationsGrid.querySelector(`[data-degeneration-index="${index}"]`);
    const canvas = tile ? tile.querySelector('canvas') : null;
    if (!canvas) return;
    const animationOptions = typeof options === 'boolean' ? { hover: options } : options;
    animateDualGraphDegenerationForce(canvas, degeneration, animationOptions);
  }

  function initialDegenerationLayout(degeneration) {
    const method = normalizeDualGraphDegenerationInitialLayout(state.dualGraphDegenerationInitialLayout);
    const key = `${degeneration.id}:${method}`;
    let layout = state.dualGraphDegenerationLayouts.get(key);
    if (!layout) {
      // The force distances and margins use the original 150-unit square, independent of bitmap size.
      layout = calculateGraphLayout(degeneration.graphData, 150, 150, method, true);
      fitGraph(layout, layout.width, layout.height, 18);
      state.dualGraphDegenerationLayouts.set(key, layout);
    }
    return layout;
  }

  function repaintDualGraphDegenerationCanvases() {
    const grid = refs.dualGraphDegenerationsGrid;
    if (!grid) return;
    // Measure the completed grid before any bitmap writes trigger layout again.
    const canvases = grid.querySelectorAll('canvas');
    const sizes = Array.from(canvases, canvas => canvas.getBoundingClientRect().width);
    canvases.forEach((canvas, index) => {
      const degeneration = state.dualGraphDegenerations[index];
      const layout = state.dualGraphDegenerationCurrentLayouts.get(degeneration.id);
      drawMiniDualGraph(canvas, degeneration.graphData, layout, sizes[index]);
    });
  }

  function animateDualGraphDegenerationForce(canvas, degeneration, options = {}) {
    const graphData = degeneration.graphData;
    const animationKey = degeneration.id;
    const existing = state.dualGraphDegenerationAnimations.get(animationKey);
    if (existing) {
      if (options.timed) {
        existing.stopped = true;
        window.cancelAnimationFrame(existing.frameId);
        state.dualGraphDegenerationAnimations.delete(animationKey);
      } else {
        existing.hover = existing.hover || !!options.hover;
        return;
      }
    }
    const initialLayout = initialDegenerationLayout(degeneration);
    const startLayout = cloneGraphLayout(initialLayout);
    let targetLayout = state.dualGraphDegenerationLayouts.get(`${degeneration.id}:force`);
    if (!targetLayout) {
      targetLayout = calculateMiniForceDegenerationLayout(graphData, initialLayout);
      state.dualGraphDegenerationLayouts.set(`${degeneration.id}:force`, targetLayout);
    }

    let frame = 0;
    const maxFrames = 64;
    const endAt = options.timed && Number.isFinite(options.duration)
      ? layoutNow() + Math.max(0, options.duration)
      : null;
    const animation = {
      frameId: 0,
      hover: !!options.hover,
      timed: !!options.timed,
      stopped: false
    };
    const tick = () => {
      if (!state.dualGraphDegenerationAnimations.has(animationKey) || animation.stopped) return;
      if (frame < maxFrames) {
        const t = easeInOutCubic(Math.min(1, frame / maxFrames));
        const layout = interpolateGraphLayout(startLayout, targetLayout, t);
        drawMiniDualGraph(canvas, graphData, layout);
        state.dualGraphDegenerationCurrentLayouts.set(degeneration.id, cloneGraphLayout(layout));
      } else {
        applyMiniDegenerationForces(targetLayout, graphData, 0.12);
        shrinkMiniDegenerationLegs(targetLayout, graphData, 0.1);
        stepGraphLayout(targetLayout, 0.72, 20);
        drawMiniDualGraph(canvas, graphData, targetLayout);
        state.dualGraphDegenerationCurrentLayouts.set(degeneration.id, cloneGraphLayout(targetLayout));
        state.dualGraphDegenerationLayouts.set(`${degeneration.id}:force`, targetLayout);
      }
      frame += 1;
      if (animation.timed && endAt !== null && layoutNow() >= endAt) {
        drawMiniDualGraph(canvas, graphData, targetLayout);
        state.dualGraphDegenerationCurrentLayouts.set(degeneration.id, cloneGraphLayout(targetLayout));
        state.dualGraphDegenerationAnimations.delete(animationKey);
        return;
      }
      if (!animation.hover && !animation.timed && frame >= maxFrames) {
        drawMiniDualGraph(canvas, graphData, targetLayout);
        state.dualGraphDegenerationCurrentLayouts.set(degeneration.id, cloneGraphLayout(targetLayout));
        state.dualGraphDegenerationAnimations.delete(animationKey);
        return;
      }
      animation.frameId = window.requestAnimationFrame(tick);
    };
    state.dualGraphDegenerationAnimations.set(animationKey, animation);
    animation.frameId = window.requestAnimationFrame(tick);
  }

  function stopDualGraphDegenerationForce(index) {
    clearDualGraphDegenerationHoverTimer();
    const degeneration = state.dualGraphDegenerations[index];
    if (!degeneration) return;
    const animation = state.dualGraphDegenerationAnimations.get(degeneration.id);
    if (!animation) return;
    if (animation.timed) {
      animation.hover = false;
      return;
    }
    animation.stopped = true;
    window.cancelAnimationFrame(animation.frameId);
    state.dualGraphDegenerationAnimations.delete(degeneration.id);
  }

  function clearDualGraphDegenerationAnimations() {
    state.dualGraphDegenerationAnimations.forEach((animation) => {
      if (animation) {
        animation.stopped = true;
        window.cancelAnimationFrame(animation.frameId);
      }
    });
    state.dualGraphDegenerationAnimations.clear();
  }

  function calculateMiniForceDegenerationLayout(graphData, initialLayout) {
    const layout = cloneGraphLayout(initialLayout);
    shrinkMiniDegenerationLegs(layout, graphData, 0.58);
    for (let iteration = 0; iteration < 110; iteration += 1) {
      const alpha = 0.16 * (1 - (iteration / 140));
      applyMiniDegenerationForces(layout, graphData, alpha);
      shrinkMiniDegenerationLegs(layout, graphData, 0.18);
      stepGraphLayout(layout, 0.68, 26);
    }
    shrinkMiniDegenerationLegs(layout, graphData, 0.42);
    return layout;
  }

  function shrinkMiniDegenerationLegs(layout, graphData, amount) {
    graphData.legs.forEach((leg, legIndex) => {
      const legNode = layout.nodeMap.get(`l${legIndex}`);
      const vertexNode = layout.nodeMap.get(`v${leg.vertex}`);
      if (!legNode || !vertexNode) return;
      const target = 34;
      const dx = legNode.x - vertexNode.x;
      const dy = legNode.y - vertexNode.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nextX = vertexNode.x + (dx / dist) * target;
      const nextY = vertexNode.y + (dy / dist) * target;
      legNode.x += (nextX - legNode.x) * amount;
      legNode.y += (nextY - legNode.y) * amount;
      legNode.vx *= 0.5;
      legNode.vy *= 0.5;
    });
  }

  function applyMiniDegenerationForces(layout, graphData, alpha) {
    const nodes = layout.nodes;
    const forceAlpha = Number.isFinite(alpha) ? Math.max(0, alpha) : 1;
    const repulsionStrength = 620 * forceAlpha;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const distSq = dx * dx + dy * dy + 1;
        const dist = Math.sqrt(distSq);
        const force = repulsionStrength / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        nodes[i].vx -= fx;
        nodes[i].vy -= fy;
        nodes[j].vx += fx;
        nodes[j].vy += fy;
      }
    }

    graphData.edges.forEach((edge, edgeIndex) => {
      const fromNode = layout.nodeMap.get(`v${edge.from}`);
      const toNode = layout.nodeMap.get(`v${edge.to}`);
      if (!fromNode || !toNode) return;
      if (edge.from === edge.to) {
        const node0 = layout.nodeMap.get(`e${edgeIndex}_0`);
        const node1 = layout.nodeMap.get(`e${edgeIndex}_1`);
        const node2 = layout.nodeMap.get(`e${edgeIndex}_2`);
        if (node0 && node1 && node2) {
          applySpringForce(fromNode, node0, 0.026 * forceAlpha, MINI_FORCE_EDGE_LENGTH);
          applySpringForce(node0, node1, 0.026 * forceAlpha, MINI_FORCE_EDGE_LENGTH);
          applySpringForce(node1, node2, 0.026 * forceAlpha, MINI_FORCE_EDGE_LENGTH);
          applySpringForce(node2, fromNode, 0.026 * forceAlpha, MINI_FORCE_EDGE_LENGTH);
        }
        return;
      }
      const edgeNode = layout.nodeMap.get(`e${edgeIndex}`);
      if (edgeNode) {
        applySpringForce(fromNode, edgeNode, 0.036 * forceAlpha, MINI_FORCE_EDGE_LENGTH);
        applySpringForce(toNode, edgeNode, 0.036 * forceAlpha, MINI_FORCE_EDGE_LENGTH);
      }
    });

    graphData.legs.forEach((leg, legIndex) => {
      const legNode = layout.nodeMap.get(`l${legIndex}`);
      const vertexNode = layout.nodeMap.get(`v${leg.vertex}`);
      if (!legNode || !vertexNode) return;
      applySpringForce(vertexNode, legNode, 0.03 * forceAlpha, 34);
    });

    const centerX = layout.width / 2;
    const centerY = layout.height / 2;
    nodes.forEach((node) => {
      node.vx += (centerX - node.x) * 0.002 * forceAlpha;
      node.vy += (centerY - node.y) * 0.002 * forceAlpha;
    });
  }

  function cloneGraphLayout(layout) {
    const nodes = layout.nodes.map((node) => ({ ...node, vx: 0, vy: 0, fixed: false }));
    const nodeMap = new Map(nodes.map((node) => [node.id, node]));
    return {
      nodes,
      nodeMap,
      width: layout.width,
      height: layout.height,
      method: layout.method
    };
  }

  function interpolateGraphLayout(fromLayout, toLayout, amount) {
    const t = clamp(amount, 0, 1);
    const nodes = fromLayout.nodes.map((fromNode) => {
      const toNode = toLayout.nodeMap.get(fromNode.id) || fromNode;
      return {
        ...fromNode,
        x: fromNode.x + ((toNode.x - fromNode.x) * t),
        y: fromNode.y + ((toNode.y - fromNode.y) * t),
        vx: 0,
        vy: 0,
        fixed: false
      };
    });
    return {
      nodes,
      nodeMap: new Map(nodes.map((node) => [node.id, node])),
      width: fromLayout.width,
      height: fromLayout.height,
      method: toLayout.method
    };
  }

  function easeInOutCubic(t) {
    const value = clamp(t, 0, 1);
    return value < 0.5
      ? 4 * value * value * value
      : 1 - Math.pow(-2 * value + 2, 3) / 2;
  }

  function lerpPoint(from, to, amount) {
    if (!from || !to) return from || to || { x: 0, y: 0 };
    return {
      x: from.x + ((to.x - from.x) * amount),
      y: from.y + ((to.y - from.y) * amount)
    };
  }

  function stepGraphLayout(layout, damping = 0.85, margin = 16, stopAtBoundary = false) {
    layout.nodes.forEach((node) => {
      if (node.fixed) return;
      node.x += node.vx;
      node.y += node.vy;
      node.vx *= damping;
      node.vy *= damping;
      if (stopAtBoundary) {
        if (node.x<margin || node.x>layout.width-margin) node.vx=0;
        if (node.y<margin || node.y>layout.height-margin) node.vy=0;
      }
      node.x = clamp(node.x, margin, layout.width - margin);
      node.y = clamp(node.y, margin, layout.height - margin);
    });
  }

  function drawMiniDualGraph(canvas, graphData, layout, size = canvas.getBoundingClientRect().width) {
    if (!size) return;
    const pixels = Math.round(size * (window.devicePixelRatio || 1));
    if (canvas.width !== pixels) canvas.width = pixels;
    if (canvas.height !== pixels) canvas.height = pixels;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(pixels / size, 0, 0, pixels / size, 0, 0);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    const scale = size / layout.width;
    ctx.scale(scale, scale);
    ctx.strokeStyle = GRAPH_COLOR;
    graphData.edges.forEach((edge, edgeIndex) => {
      ctx.lineWidth = (edgeIndex === graphData.edges.length - 1 ? 2.8 : 2) / scale;
      drawLayoutEdgePath(ctx, layout, edge, edgeIndex);
    });
    graphData.legs.forEach((leg, i) => drawDualGraphLeg(ctx, layout, leg, i, true));
    graphData.vertices.forEach((vertex) => {
      const node = layout.nodeMap.get(`v${vertex.index}`);
      if (!node) return;
      drawDualGraphVertex(ctx, node.x, node.y, vertex.genus || 0, 12);
    });
    ctx.restore();
  }

  function drawLayoutEdgePath(ctx, layout, edge, i, sample=false) {
    const a=layout.nodeMap.get('v'+edge.from), b=layout.nodeMap.get('v'+edge.to), key='e'+i;
    const path=[{x:a.x,y:a.y,s:0}];
    function arc(control,end) {
      ctx?.quadraticCurveTo(control.x,control.y,end.x,end.y);
      if (!sample) return;
      const start=path.at(-1);
      for (let j=1;j<=48;j++) {
        const p=quadraticPoint(start,control,end,j/48), prev=path.at(-1);
        path.push({...p,s:prev.s+Math.hypot(p.x-prev.x,p.y-prev.y)});
      }
    }
    ctx?.beginPath();
    ctx?.moveTo(a.x,a.y);
    if (a===b) {
      const [u,v,w]=[0,1,2].map(n=>layout.nodeMap.get(key+'_'+n));
      arc(u,lerpPoint(u,v,.5));arc(v,lerpPoint(v,w,.5));arc(w,a);
    } else arc(layout.nodeMap.get(key)||lerpPoint(a,b,.5),b);
    ctx?.stroke();
    return path;
  }

  function graphPosition(path,at) {
    const s=at*path.at(-1).s, i=Math.max(1,path.findIndex(p=>p.s>=s)), a=path[i-1], b=path[i];
    return {...lerpPoint(a,b,(s-a.s)/(b.s-a.s||1)), angle:Math.atan2(b.y-a.y,b.x-a.x)};
  }

  function nearestGraphEdge(paths,point) {
    let best={distance:Infinity};
    paths.forEach((path,edge)=>{
      for (let i=1;i<path.length;i++) {
        const a=path[i-1],b=path[i],{distance,t}=projectPointToSegment(point,a,b);
        if (distance<best.distance) best={distance,edge,at:(a.s+t*(b.s-a.s))/(path.at(-1).s||1)};
      }
    });
    return best;
  }

  function drawGraphLabels(ctx,layout,options,legLabels) {
    const blue='#4f73c6', occupied=[...layout.paths.flat(),...layout.vertices,...layout.points,...legLabels];
    const legs=state.dualGraphData.legs.map((l,i)=>[layout.vertices[l.vertex],layout.nodeMap.get('l'+i)]);
    function label(anchor,text,color,angle) {
      const length=angle!=null;
      ctx.font=(length?'16px ':'italic 18px ')+GRAPH_FONT;
      const r=ctx.measureText(text).width/2;
      // A length goes on the outer side of its edge when there is room.
      if (length && Math.cos(angle)*(anchor.y-layout.height/2)<Math.sin(angle)*(anchor.x-layout.width/2)) angle+=Math.PI;
      let best=-Infinity, pos;
      for (let i=0;i<(length?2:8);i++) {
        const a=length?angle+Math.PI*(.5+i):Math.PI*(i-1)/4;
        const x=anchor.x+Math.cos(a)*(r+14),y=anchor.y+Math.sin(a)*22;
        let gap=Math.min(x-r,layout.width-x-r,y-8,layout.height-y-8);
        for (const p of occupied) gap=Math.min(gap,Math.hypot(x-p.x,y-p.y)-(p.r||0));
        for (const [u,v] of legs) gap=Math.min(gap,projectPointToSegment({x,y},u,v).distance);
        if (gap>best) { best=gap;pos={x,y,r:Math.max(r,8)}; }
        if (gap>=12) break;
      }
      occupied.push(pos);
      ctx.strokeStyle='#fffdf8';ctx.lineWidth=4;ctx.fillStyle=color;
      ctx.strokeText(text,pos.x,pos.y);ctx.fillText(text,pos.x,pos.y);
    }
    ctx.textAlign='center';ctx.textBaseline='middle';
    layout.paths.forEach((path,i)=>{const p=graphPosition(path,.5);label(p,String(options.lengths[i]),GRAPH_COLOR,p.angle);});
    label(layout.vertices[options.base],'p₀',GRAPH_COLOR);
    layout.points.forEach((p,i)=>{
      ctx.fillStyle=blue;circle(ctx,p.x,p.y,5.5);
      label(p,'p'+window.MathWorkspacePlaces.subscript(i+1),blue);
    });
  }

  function enumerateDualGraphDivisorDegenerations(graphData) {
    const base = normalizedStableGraphFromDualGraph(graphData);
    const degenerations = [];
    const seen = new Map();

    base.vertices.forEach((vertex) => {
      if (vertex.genus > 0) {
        addDualGraphDegeneration(degenerations, seen, createNonseparatingDegeneration(base, vertex), base);
      }
      separatingVertexDegenerations(base, vertex).forEach((degeneration) => {
        addDualGraphDegeneration(degenerations, seen, degeneration, base);
      });
    });

    return degenerations;
  }

  function dualGraphDegenerationSourceKey(graphData) {
    return stableGraphCanonicalKey(normalizedStableGraphFromDualGraph(graphData));
  }

  function addDualGraphDegeneration(target, seen, degeneration, source) {
    if (!degeneration) return;
    const graph = degeneration.graphData, legs = stableGraphExternalLegsByVertex(graph);
    const key = graph.vertices.map(v => stableGraphVertexSignature(v, legs)).sort().join(';');
    const candidates = seen.get(key) || [];
    if (candidates.some(other => stableGraphIsomorphismCount(graph, other) > 0)) return;
    candidates.push(graph);
    seen.set(key, candidates);
    graph.standardDecorations = source.standardDecorations;
    degeneration.id = `deg${target.length}`;
    degeneration.multiplicity = contractionMultiplicity(graph, source);
    target.push(degeneration);
  }

  function normalizedStableGraphFromDualGraph(graphData) {
    return {
      standardDecorations: graphData.standardDecorations,
      vertices: graphData.vertices.map((vertex) => ({
        index: vertex.index,
        genus: Number.isInteger(Number(vertex.genus)) ? Number(vertex.genus) : 0
      })),
      edges: graphData.edges.map((edge) => ({
        from: edge.from,
        to: edge.to,
        halfEdges: Array.isArray(edge.halfEdges) ? edge.halfEdges.slice(0, 2) : undefined
      })),
      legs: graphData.legs.map((leg) => ({
        vertex: leg.vertex,
        halfEdge: Number.isInteger(Number(leg.halfEdge)) ? Number(leg.halfEdge) : null,
        label: leg.label || '',
        key: halfEdgeDecorationKey(leg)
      }))
    };
  }

  function createNonseparatingDegeneration(base, vertex) {
    const graphData = cloneStableGraph(base);
    const target = graphData.vertices.find((item) => item.index === vertex.index);
    if (!target || target.genus <= 0) return null;
    target.genus -= 1;
    graphData.edges.push({ from: target.index, to: target.index });
    return { graphData };
  }

  function separatingVertexDegenerations(base, vertex) {
    const flags = stableGraphFlagsAtVertex(base, vertex.index);
    if (!flags.length && vertex.genus === 0) return [];
    const results = [];
    const subsets = flagSubsets(flags.length);

    for (let leftGenus = 0; leftGenus <= vertex.genus; leftGenus += 1) {
      const rightGenus = vertex.genus - leftGenus;
      for (const subset of subsets) {
        if (!isCanonicalStableSplitSubset(subset, flags.length, leftGenus, rightGenus)) continue;
        if (!stableVertexCondition(leftGenus, subset.size + 1)) continue;
        if (!stableVertexCondition(rightGenus, flags.length - subset.size + 1)) continue;
        results.push(createSeparatingDegeneration(base, vertex, leftGenus, rightGenus, flags, subset));
      }
    }

    return results.filter(Boolean);
  }

  function createSeparatingDegeneration(base, vertex, leftGenus, rightGenus, flags, subset) {
    const leftIndex = nextSyntheticVertexIndex(base);
    const rightIndex = leftIndex + 1;
    const graphData = {
      vertices: base.vertices
        .filter((item) => item.index !== vertex.index)
        .map((item) => ({ ...item }))
        .concat([
          { index: leftIndex, genus: leftGenus },
          { index: rightIndex, genus: rightGenus }
        ]),
      edges: [],
      legs: []
    };

    base.edges.forEach((edge, edgeIndex) => {
      if (edge.from !== vertex.index && edge.to !== vertex.index) {
        graphData.edges.push({ ...edge });
        return;
      }
      const from = edge.from === vertex.index
        ? splitTargetForFlag(flags, subset, `e:${edgeIndex}:from`, leftIndex, rightIndex)
        : edge.from;
      const to = edge.to === vertex.index
        ? splitTargetForFlag(flags, subset, `e:${edgeIndex}:to`, leftIndex, rightIndex)
        : edge.to;
      graphData.edges.push({ ...edge, from, to });
    });

    base.legs.forEach((leg, legIndex) => {
      if (leg.vertex !== vertex.index) {
        graphData.legs.push({ ...leg });
        return;
      }
      graphData.legs.push({
        ...leg,
        vertex: splitTargetForFlag(flags, subset, `l:${legIndex}`, leftIndex, rightIndex)
      });
    });
    graphData.edges.push({ from: leftIndex, to: rightIndex });
    return { graphData };
  }

  function cloneStableGraph(graphData) {
    return {
      vertices: graphData.vertices.map((vertex) => ({ ...vertex })),
      edges: graphData.edges.map((edge) => ({ ...edge })),
      legs: graphData.legs.map((leg) => ({ ...leg }))
    };
  }

  function stableGraphFlagsAtVertex(graphData, vertexIndex) {
    const flags = [];
    graphData.edges.forEach((edge, edgeIndex) => {
      if (edge.from === vertexIndex) flags.push({ key: `e:${edgeIndex}:from` });
      if (edge.to === vertexIndex) flags.push({ key: `e:${edgeIndex}:to` });
    });
    graphData.legs.forEach((leg, legIndex) => {
      if (leg.vertex === vertexIndex) flags.push({ key: `l:${legIndex}` });
    });
    return flags;
  }

  function splitTargetForFlag(flags, subset, key, leftIndex, rightIndex) {
    const index = flags.findIndex((flag) => flag.key === key);
    if (index < 0) return rightIndex;
    return subset.has(index) ? leftIndex : rightIndex;
  }

  function isCanonicalStableSplitSubset(subset, flagCount, leftGenus, rightGenus) {
    if (flagCount === 0) return leftGenus <= rightGenus;
    if (leftGenus !== rightGenus) return leftGenus < rightGenus;
    return subsetSignature(subset, flagCount) <= subsetSignature(complementSubset(subset, flagCount), flagCount);
  }

  function nextSyntheticVertexIndex(graphData) {
    return graphData.vertices.reduce((max, vertex) => Math.max(max, vertex.index), -1) + 1;
  }

  function stableVertexCondition(genus, valence) {
    return (2 * genus) - 2 + valence > 0;
  }

  function flagSubsets(count) {
    const subsets = [new Set()];
    for (let index = 0; index < count; index += 1) {
      const currentLength = subsets.length;
      for (let entry = 0; entry < currentLength; entry += 1) {
        const next = new Set(subsets[entry]);
        next.add(index);
        subsets.push(next);
      }
    }
    return subsets;
  }

  function complementSubset(subset, count) {
    const complement = new Set();
    for (let index = 0; index < count; index += 1) {
      if (!subset.has(index)) complement.add(index);
    }
    return complement;
  }

  function subsetSignature(subset, count) {
    let text = '';
    for (let index = 0; index < count; index += 1) {
      text += subset.has(index) ? '1' : '0';
    }
    return text;
  }

  function stableGraphCanonicalKey(graphData) {
    const vertices = graphData.vertices
      .map((vertex) => `${vertex.index}:${Number.isInteger(Number(vertex.genus)) ? Number(vertex.genus) : 0}`)
      .sort()
      .join('|');
    const edges = graphData.edges
      .map((edge) => edge.from <= edge.to ? `${edge.from}-${edge.to}` : `${edge.to}-${edge.from}`)
      .sort()
      .join('|');
    const legs = graphData.legs
      .map((leg) => `${leg.vertex}:${Number.isInteger(Number(leg.halfEdge)) ? Number(leg.halfEdge) : (leg.key || '')}`)
      .sort()
      .join('|');
    return `${vertices}::${edges}::${legs}`;
  }

  function countDualGraphComponents(graphData) {
    const vertices = graphData.vertices.map((vertex) => vertex.index);
    if (!vertices.length) return 0;

    const parent = new Map(vertices.map((index) => [index, index]));
    const findRoot = (index) => {
      const current = parent.get(index);
      if (current === index) return index;
      const root = findRoot(current);
      parent.set(index, root);
      return root;
    };
    const unite = (left, right) => {
      const leftRoot = findRoot(left);
      const rightRoot = findRoot(right);
      if (leftRoot !== rightRoot) parent.set(rightRoot, leftRoot);
    };

    graphData.edges.forEach((edge) => {
      if (parent.has(edge.from) && parent.has(edge.to)) unite(edge.from, edge.to);
    });

    return new Set(vertices.map(findRoot)).size;
  }

  function dualGraphVertexValences(graphData) {
    const valences = new Map(graphData.vertices.map((vertex) => [vertex.index, 0]));

    graphData.edges.forEach((edge) => {
      if (valences.has(edge.from)) valences.set(edge.from, valences.get(edge.from) + 1);
      if (valences.has(edge.to)) valences.set(edge.to, valences.get(edge.to) + 1);
    });
    graphData.legs.forEach((leg) => {
      if (valences.has(leg.vertex)) valences.set(leg.vertex, valences.get(leg.vertex) + 1);
    });

    return valences;
  }

  function buildDualGraphExport(report, lattice) {
    const graphData = collectDualGraphData(report);
    if (!graphData.isValid) {
      return {
        isValid: false,
        status: graphData.reason || 'Not available',
        format: 'Graph : [genera] [half-edges at vertices] [(edge half-edge pairs)]',
        graph: null,
        text: '',
        decorations: {},
        vertices: [],
        edges: [],
        legs: []
      };
    }
    const standard = exportStandardDualGraphRecord(graphData);

    return {
      isValid: true,
      status: `${graphData.vertices.length} vertices, ${graphData.edges.length} edges, ${graphData.legs.length} legs`,
      format: standard.format,
      graph: standard.graph,
      text: standard.text,
      decorations: standard.decorations,
      vertices: graphData.vertices.map((vertex) => ({
        index: vertex.index,
        row: Number.isInteger(Number(vertex.row)) ? Number(vertex.row) + 1 : null,
        col: Number.isInteger(Number(vertex.col)) ? Number(vertex.col) + 1 : null,
        sourceIndex: Number.isInteger(Number(vertex.sourceIndex)) ? Number(vertex.sourceIndex) : null,
        genus: Number.isInteger(Number(vertex.genus)) ? Number(vertex.genus) : 0,
        spokes: dualGraphVertexSpokes(vertex).map((dir) => ({
          dir,
          name: lattice.dirNames[dir]
        })),
        layout: dualGraphNodeExport(`v${vertex.index}`)
      })),
      edges: graphData.edges.map((edge, edgeIndex) => ({
        index: edgeIndex,
        from: edge.from,
        to: edge.to,
        halfEdges: Array.isArray(edge.halfEdges) ? edge.halfEdges.slice(0, 2) : [edge.fromHalfEdge, edge.toHalfEdge].filter((value) => Number.isInteger(Number(value))),
        fromSpoke: dualGraphSpokeExport(edge.fromSpoke, lattice),
        toSpoke: dualGraphSpokeExport(edge.toSpoke, lattice),
        path: exportDualGraphPath(edge.path, lattice),
        layoutControls: edge.from === edge.to
          ? [`e${edgeIndex}_0`, `e${edgeIndex}_1`, `e${edgeIndex}_2`].map(dualGraphNodeExport).filter(Boolean)
          : [dualGraphNodeExport(`e${edgeIndex}`)].filter(Boolean)
      })),
      legs: graphData.legs.map((leg, legIndex) => ({
        index: legIndex,
        vertex: leg.vertex,
        halfEdge: leg.halfEdge,
        spoke: dualGraphSpokeExport(leg.spoke, lattice),
        key: halfEdgeDecorationKey(leg),
        label: leg.label || '',
        path: exportDualGraphPath(leg.path, lattice),
        layout: dualGraphNodeExport(`l${legIndex}`)
      }))
    };
  }

  function buildDualGraphOnlyExport(report) {
    const graphData = collectDualGraphData(report);
    if (!graphData.isValid) {
      return {
        reason: graphData.reason || 'graph unavailable',
        graph: '',
        decorations: {}
      };
    }

    return conciseStandardDualGraphExport(graphData);
  }

  function dualGraphVertexSpokes(vertex) {
    if (Array.isArray(vertex.spokes) && vertex.spokes.length) return vertex.spokes.slice();
    const sourceIndex = Number(vertex.sourceIndex);
    if (Number.isInteger(sourceIndex) && sourceIndex >= 0 && sourceIndex < state.tiles.length) {
      return normalizeVertexTile(state.tiles[sourceIndex]);
    }
    return [];
  }

  function dualGraphSpokeExport(dir, lattice) {
    const value = Number(dir);
    if (!Number.isInteger(value)) return { dir: null, name: '' };
    return {
      dir: value,
      name: lattice.dirNames[value] || ''
    };
  }

  function exportStandardDualGraphRecord(graphData) {
    const graph = standardDualGraphFromGraphData(graphData);
    const normalized = normalizeStandardDualGraphInput(graph);
    if (!normalized.isValid) {
      return {
        format: 'Graph : [genera] [half-edges at vertices] [(edge half-edge pairs)]',
        graph: null,
        text: '',
        decorations: {}
      };
    }
    return {
      format: 'Graph : [genera] [half-edges at vertices] [(edge half-edge pairs)]',
      graph: standardDualGraphPlain(normalized),
      text: formatStandardDualGraphText(normalized),
      decorations: { ...normalized.decorations }
    };
  }

  function conciseStandardDualGraphExport(graphData) {
    return conciseStandardDualGraphRecordExport(exportStandardDualGraphRecord(graphData));
  }

  function conciseStandardDualGraphRecordExport(standard) {
    const decorations = standard.decorations || {};
    return Object.keys(decorations).length
      ? { graph: standard.text, decorations }
      : standard.text;
  }

  function formatConciseDualGraphPayload(payload) {
    if (typeof payload === 'string') return payload;
    if (Array.isArray(payload) && payload.every((entry) => typeof entry === 'string')) {
      return payload.join('\n');
    }
    return JSON.stringify(payload, null, 2);
  }

  function standardDualGraphFromGraphData(graphData) {
    const vertexOrder = graphData.vertices.map((vertex) => vertex.index);
    const vertexPosition = new Map(vertexOrder.map((index, position) => [index, position]));
    const genera = graphData.vertices.map((vertex) => (
      Number.isInteger(Number(vertex.genus)) ? Number(vertex.genus) : 0
    ));
    const legs = genera.map(() => []);
    const edges = [];
    const decorations = { ...graphData.standardDecorations };
    let nextHalfEdge = 1;
    const usedHalfEdges = new Set();
    const reservedHalfEdges = new Set();
    graphData.edges.forEach((edge) => {
      const edgeHalfEdges = Array.isArray(edge.halfEdges) ? edge.halfEdges : [edge.fromHalfEdge, edge.toHalfEdge];
      edgeHalfEdges.forEach((halfEdge) => {
        const value = Number(halfEdge);
        if (Number.isInteger(value)) reservedHalfEdges.add(value);
      });
    });
    graphData.legs.forEach((leg) => {
      const value = Number(leg.halfEdge);
      if (Number.isInteger(value)) reservedHalfEdges.add(value);
    });
    nextHalfEdge = Math.max(0, ...reservedHalfEdges) + 1;

    const allocateHalfEdge = (preferred) => {
      const candidate = Number(preferred);
      if (Number.isInteger(candidate) && !usedHalfEdges.has(candidate)) {
        usedHalfEdges.add(candidate);
        nextHalfEdge = Math.max(nextHalfEdge, candidate + 1);
        return candidate;
      }
      while (usedHalfEdges.has(nextHalfEdge) || reservedHalfEdges.has(nextHalfEdge)) nextHalfEdge += 1;
      const halfEdge = nextHalfEdge;
      usedHalfEdges.add(halfEdge);
      nextHalfEdge += 1;
      return halfEdge;
    };

    graphData.edges.forEach((edge) => {
      const from = vertexPosition.get(edge.from);
      const to = vertexPosition.get(edge.to);
      if (from == null || to == null) return;
      const edgeHalfEdges = Array.isArray(edge.halfEdges) ? edge.halfEdges : [edge.fromHalfEdge, edge.toHalfEdge];
      const fromHalfEdge = allocateHalfEdge(edgeHalfEdges[0]);
      const toHalfEdge = allocateHalfEdge(edgeHalfEdges[1]);
      legs[from].push(fromHalfEdge);
      legs[to].push(toHalfEdge);
      edges.push([fromHalfEdge, toHalfEdge]);
    });

    graphData.legs.forEach((leg) => {
      const vertex = vertexPosition.get(leg.vertex);
      if (vertex == null) return;
      const halfEdge = allocateHalfEdge(leg.halfEdge);
      legs[vertex].push(halfEdge);
      const label = normalizeHalfEdgeDecoration(leg.label);
      if (label) decorations[halfEdge] = label;
    });

    return { genera, legs, edges, decorations };
  }

  function exportDualGraphPath(path, lattice) {
    return path.map((step) => ({
      index: step.index,
      row: Math.floor(step.index / state.cols) + 1,
      col: (step.index % state.cols) + 1,
      dir: step.dir,
      name: lattice.dirNames[step.dir]
    }));
  }

  function dualGraphNodeExport(id) {
    if (!state.dualGraphLayout || !state.dualGraphLayout.nodeMap) return null;
    const node = state.dualGraphLayout.nodeMap.get(id);
    if (!node) return null;
    return {
      x: Number(node.x.toFixed(2)),
      y: Number(node.y.toFixed(2))
    };
  }

  function renderDualGraphVisualization(graphData) {
    if (!state.showDualGraphCanvas) return;
    const canvas = refs.dualGraphCanvas;
    if (!canvas) return;

    const { width: displayWidth, height: displayHeight } = dualGraphLayoutSize();
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(displayWidth * ratio), height = Math.round(displayHeight * ratio);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(width / displayWidth, 0, 0, height / displayHeight, 0, 0);
    ctx.clearRect(0, 0, displayWidth, displayHeight);

    const layout = ensureDualGraphLayout(graphData), options=state.graphOptions;
    if (layout.width!==displayWidth || layout.height!==displayHeight) fitGraph(layout,displayWidth,displayHeight);
    if (layout.method==='force' && layout.lengths!==JSON.stringify(options?.metric ? options.lengths : null)) settleGraph(layout,graphData);
    ctx.strokeStyle = GRAPH_COLOR;
    layout.paths=graphData.edges.map((edge,i)=>{
      ctx.lineWidth=state.focusedEdge===i ? 5 : 2.8;
      return drawLayoutEdgePath(ctx,layout,edge,i,true);
    });
    const legLabels=graphData.legs.map((leg,i)=>drawDualGraphLeg(ctx,layout,leg,i)).filter(Boolean);
    layout.vertices=graphData.vertices.map(v=>layout.nodeMap.get('v'+v.index));
    layout.vertices.forEach(({x,y},i)=>drawDualGraphVertex(ctx,x,y,graphData.vertices[i].genus,14,false,options?.metric && options.base===i));
    layout.points=options?.metric ? options.points.map(p=>graphPosition(layout.paths[p.edge],p.at)) : [];
    if (options?.metric) drawGraphLabels(ctx,layout,options,legLabels);
  }

  function drawDualGraphLeg(ctx, layout, leg, i, mini = false) {
    const end = layout.nodeMap.get(`l${i}`);
    const start = layout.nodeMap.get(`v${leg.vertex}`);
    if (!start || !end) return;
    ctx.lineWidth = mini ? 1.2 : 1.4;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    const label = leg.label || (!mini && halfEdgeDecorationValue(halfEdgeDecorationKey(leg)));
    if (!label) return;
    const dir = normalizeVector(end.x - start.x, end.y - start.y, 0, -1);
    const offset = mini ? 9 : 13;
    const x=end.x+dir.x*offset, y=end.y+dir.y*offset;
    drawPlainTextLabel(ctx, x, y, label, GRAPH_COLOR, mini ? 11 : 17, 'center', GRAPH_FONT);
    if (!mini) return {x,y,r:Math.max(8,String(label).length*4.5)};
  }

  function drawDualGraphVertex(ctx, x, y, decoration, fontSize = 14, highlighted = false, base = false) {
    const text = decoration ? String(decoration) : '';
    ctx.save();
    ctx.font = `${fontSize}px ${GRAPH_FONT}`;
    const radius = text ? Math.max(7, ctx.measureText(text).width / 2 + 4, fontSize * 0.68) : 7;
    ctx.fillStyle = base ? '#fffdf8' : '#b5d3cb';
    ctx.strokeStyle = GRAPH_COLOR;
    ctx.lineWidth = highlighted ? 3 : 1.6;
    circle(ctx, x, y, radius);
    ctx.stroke();

    if (text) {
      ctx.fillStyle = '#1d5249';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + fontSize * 0.03);
    }
    ctx.restore();
  }

  function curvePicture(graph, layout, width, height) {
    const pi = Math.PI, steps = 48, angle = (a,b) => Math.atan2(b.y-a.y,b.x-a.x);
    const step = (p,a,d) => ({x:p.x+d*Math.cos(a), y:p.y+d*Math.sin(a)});
    const routes = new Map(graph.vertices.map(v => [v.index, {center:layout.nodeMap.get('v'+v.index), visits:[], legs:[]}]));
    graph.legs.forEach(({vertex,label},i) => routes.get(vertex).legs.push({vertex, leg:i, text:String(label || i+1)}));
    const nodes = graph.edges.map((edge,i) => {
      const {x,y} = graphPosition(drawLayoutEdgePath(null,layout,edge,i,true),.5);
      const node = {x,y}, loop = edge.from===edge.to;
      for (const v of loop ? [edge.from] : [edge.from,edge.to]) {
        const {center,visits} = routes.get(v);
        visits.push({x,y,edge:i,loop,ray:angle(center,node)});
      }
      return node;
    });

    // Open the cyclic order in its widest gap. Each loop has two visits at the same point.
    const pairs = nodes.map(()=>[]), spans = [];
    for (const {visits} of routes.values()) {
      visits.sort((a,b)=>a.ray-b.ray);
      let gap = -1, start = 0;
      visits.forEach(({ray},i)=>{
        const size = (visits[i+1]?.ray ?? visits[0].ray+2*pi)-ray-.1*visits[i].edge;
        if (size>gap) { gap=size; start=i+1; }
      });
      visits.push(...visits.splice(0,start));
      visits.forEach((p,i)=>{
        const a = visits[i-1], b = visits[i+1];
        if (a) spans.push(pointerDistance(a,p));
        if (p.loop) return;
        const bend = visits.length===2 ? .27 : -.24;
        const u = angle(a||p,p), v = angle(p,b||p);
        if (a && b) { p.middle=true; p.t=Math.atan2(Math.sin(u)+Math.sin(v),Math.cos(u)+Math.cos(v)); }
        else if (a || b) p.t = a ? u-bend : v+bend;
        else p.leaf = true;
        pairs[p.edge].push(p);
      });
    }
    // Alternate the bends along a bundle, so each lens closes at the next node.
    for (const group of layout.parallel || []) {
      const {from} = graph.edges[group[0]];
      const order = routes.get(from).visits.filter(p=>group.includes(p.edge));
      order.forEach((p,i)=>{
        const t = angle(order[0],order.at(-1)), turn = i%2 ? -.68 : .68;
        p.t = t+turn;
        pairs[p.edge].find(q=>q!==p).t = t+pi-turn;
      });
    }
    for (const [a,b] of pairs) {
      if (!a) continue;
      // A terminal component turns out toward its vertex, across the other tangent.
      if (a.leaf && b.leaf) { a.t = a.ray+pi+.7; b.t = b.ray+pi-.7; }
      else if (a.leaf || b.leaf) {
        const [p,q] = a.leaf ? [a,b] : [b,a];
        p.t = p.ray+pi+(q.middle ? .75 : .2)*Math.atan(Math.tan(q.t-p.ray+pi/2));
      }
      // Compare tangent lines modulo pi, splitting any missing crossing angle equally.
      const delta = Math.atan(Math.tan(b.t-a.t));
      const turn = (Math.sign(delta)||1)*Math.max(0,1.1-Math.abs(delta))/2;
      a.t-=turn; b.t+=turn;
    }

    const unit = spans.reduce((s,d)=>s+d,0)/(spans.length||1) || 100;
    const marks = [], arcs = graph.vertices.map(({index})=>{
      const {center,visits,legs} = routes.get(index), count = legs.length;
      const anchors = visits.flatMap(p=>p.loop ? [{...p,t:p.ray+.88},{...p,t:p.ray+pi-.88}] : [p]);
      const isolated = !anchors.length, leaf = anchors.length===1;
      if (isolated) {
        const r = unit*(count ? .22*(count-1) : .85);
        if (count===1) anchors.push({x:center.x,y:center.y,t:0});
        else anchors.push({...step(center,pi,r),t:-.42},{...step(center,0,r),t:.42});
      } else if (leaf && count) {
        const ray = anchors[0].ray+pi;
        const bearing = ray+(anchors[0].t-ray)*.3;
        anchors.push({...step(anchors[0],bearing,.44*unit*count),t:2*bearing-anchors[0].t});
      }
      const path = [{x:anchors[0].x,y:anchors[0].y}], pieces=Math.max(1,anchors.length-1);
      for (let i=1;i<anchors.length;i++) {
        const a=anchors[i-1], b=anchors[i], loop=a.loop && a.edge===b.edge;
        const d = loop ? unit*1.35 : pointerDistance(a,b)*.4;
        const u=step(a,a.t,d), v=step(b,b.t,-d);
        for (let j=1;j<=steps;j++) path.push(cubicPoint(a,u,v,b,j/steps));
      }
      // Share the marks between spans, excluding both visits at every node.
      legs.forEach((leg,i)=>{
        const span = Math.floor(i*pieces/count);
        const first = Math.ceil(span*count/pieces), last = Math.ceil((span+1)*count/pieces);
        const at = isolated ? i/(count-1||1) : leaf ? (i+1)/count : span+(i-first+1)/(last-first+1);
        marks.push({...leg,...path[Math.round(at*steps)]});
      });
      // An arc with one stop only shows by its two ends.
      return {path, start:anchors[0].t, end:anchors.at(-1).t, reach:anchors.length===1 ? 2 : isolated && !count ? 0 : 1};
    });

    // Fit once, leaving room for the open ends and unscaled type.
    const samples = arcs.flatMap(a=>a.path);
    const {minX,maxX,minY,maxY} = pointBounds(samples);
    const tail = Math.min(graph.edges.length>=3 ? 26 : 34,width/6,height/6);
    const rx = width/2-16, ry = height/2-16, cx = (minX+maxX)/2, cy = (minY+maxY)/2;
    let scale = Math.min(195/unit,2*rx/(maxX-minX||1),2*ry/(maxY-minY||1));
    for (const {path,start,end,reach} of arcs) if (reach) {
      for (const [p,t] of [[path[0],start+pi],[path.at(-1),end]]) {
        const x=p.x-cx, y=p.y-cy;
        if (x) scale=Math.min(scale,(rx-Math.sign(x)*reach*tail*Math.cos(t))/Math.abs(x));
        if (y) scale=Math.min(scale,(ry-Math.sign(y)*reach*tail*Math.sin(t))/Math.abs(y));
      }
    }
    for (const p of [...samples,...nodes,...marks]) {
      p.x = width/2+(p.x-cx)*scale;
      p.y = height/2+(p.y-cy)*scale;
    }
    for (const {path,start,end,reach} of arcs) if (reach) {
      path.unshift(step(path[0],start,-reach*tail));
      path.push(step(path.at(-1),end,reach*tail));
    }
    const labels = [], occupied = [...nodes,...marks];
    function number(p,text,size,direction=0) {
      const w = text.length*size*.3, h = size/2;
      let best = -Infinity, position;
      for (let i=0;i<16;i++) {
        const {x,y} = step(p,direction+i*pi/8,11+Math.max(w,h));
        let gap = Math.min(x-w,width-x-w,y-h,height-y-h)-14;
        for (const {path} of arcs) for (let j=1;j<path.length;j++) {
          gap = Math.min(gap,projectPointToSegment({x,y},path[j-1],path[j]).distance-Math.max(w,h));
        }
        for (const q of occupied) {
          gap = Math.min(gap,Math.max(Math.abs(x-q.x)-w-(q.w||6.2),Math.abs(y-q.y)-h-(q.h||6.2)));
        }
        if (gap>best+.01) { best=gap; position={x,y,w,h,text,size}; }
      }
      labels.push(position);
      occupied.push(position);
    }
    marks.forEach(p=>number(p,p.text,17));
    graph.vertices.forEach(({genus},i)=>{if (genus) number(arcs[i].path[0],String(genus),19,arcs[i].start+pi);});
    return {arcs:arcs.map(a=>a.path),nodes,marks,labels};
  }

  function renderAlgebraicCurveVisualization(graphData) {
    const canvas = refs.algebraicCurveCanvas;
    if (!canvas || !state.showAlgebraicCurveCanvas) return;
    const rect = canvas.getBoundingClientRect(), ratio = window.devicePixelRatio || 1;
    const width = Math.round(rect.width) || 300, height = Math.round(rect.height) || 280;
    if (canvas.width!==Math.round(width*ratio)) canvas.width = Math.round(width*ratio);
    if (canvas.height!==Math.round(height*ratio)) canvas.height = Math.round(height*ratio);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0,0,width,height);
    const {arcs,nodes,marks,labels} = curvePicture(graphData,ensureDualGraphLayout(graphData),width,height);
    ctx.strokeStyle = GRAPH_COLOR;
    ctx.lineWidth = 2.4;
    ctx.lineCap = ctx.lineJoin = 'round';
    arcs.forEach(path=>strokeSeifertSurfacePolyline(ctx,path));
    nodes.forEach(p=>{circle(ctx,p.x,p.y,5); ctx.stroke();});
    ctx.fillStyle = GRAPH_COLOR;
    marks.forEach(p=>circle(ctx,p.x,p.y,4));
    labels.forEach(p=>drawPlainTextLabel(ctx,p.x,p.y,p.text,GRAPH_COLOR,p.size,'center',GRAPH_FONT));
  }

  function projectPointToSegment(point, start, end) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSq = (dx * dx) + (dy * dy);
    if (lengthSq < 0.0001) {
      return {
        point: { x: start.x, y: start.y },
        t: 0,
        distance: Math.hypot(point.x - start.x, point.y - start.y)
      };
    }
    const rawT = (((point.x - start.x) * dx) + ((point.y - start.y) * dy)) / lengthSq;
    const t = clamp(rawT, 0, 1);
    const projected = {
      x: start.x + (dx * t),
      y: start.y + (dy * t)
    };
    return {
      point: projected,
      t,
      distance: Math.hypot(point.x - projected.x, point.y - projected.y)
    };
  }

  function renderRiemannSurfaceVisualization(graphData) {
    if (!state.showRiemannSurfaceCanvas) return;
    const canvas = refs.riemannSurfaceCanvas;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const displayWidth = Math.round(rect.width) || canvas.width || 300;
    const displayHeight = Math.round(rect.height) || canvas.height || 170;
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth;
      canvas.height = displayHeight;
    }

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, width, height);

    if (state.selectedRiemannVertex != null && !graphData.vertices.some((vertex) => vertex.index === state.selectedRiemannVertex)) {
      state.selectedRiemannVertex = null;
    }

    const model = calculateRiemannSurfaceModel(graphData, width, height);
    state.riemannSurfaceModel = model;
    if (!model.surfaces.size) return;

    drawRiemannSurfaceDomains(ctx, model);
    if (state.showRiemannBezierCurve) drawRiemannSurfaceDebugBezierCurves(ctx, model);
    if (state.showRiemannDebugCircles) drawRiemannSurfaceDebugCircles(ctx, model);
    drawRiemannSurfaceNodes(ctx, model);
  }

  function calculateRiemannSurfaceModel(graphData, width, height) {
    const layoutMap = curveGraphLayout(graphData).nodeMap;
    const sources = graphData.vertices.map(v=>({...layoutMap.get('v'+v.index),index:v.index,genus:v.genus}));
    const padding = Math.min(sources.length===1 ? 84 : 44, Math.min(width,height)*0.16);
    // Include both sides of each loop when fitting the surface to a shallow canvas.
    const bounds = pointBounds([...layoutMap.values()].filter(node=>node.type!=='leg'));
    const sourceWidth = Math.max(bounds.maxX - bounds.minX, 1);
    const sourceHeight = Math.max(bounds.maxY - bounds.minY, 1);
    // A flat chain would fill a wide canvas with long tubes.
    const scale = Math.min((width-2*padding)/sourceWidth, (height-2*padding)/sourceHeight, 160/(nearestSurfaceDistance(sources)||1));
    const sourceCenter = {
      x: (bounds.minX + bounds.maxX) / 2,
      y: (bounds.minY + bounds.maxY) / 2
    };
    const targetCenter = { x: width / 2, y: height / 2 };
    const mapPoint = (point) => ({
      x: targetCenter.x + ((point.x - sourceCenter.x) * scale),
      y: targetCenter.y + ((point.y - sourceCenter.y) * scale)
    });

    const surfaces = new Map();
    sources.forEach((source) => {
      const point = mapPoint(source);
      surfaces.set(source.index, {
        vertexIndex: source.index,
        x: point.x,
        y: point.y,
        genus: Number.isInteger(Number(source.genus)) ? Number(source.genus) : 0,
        arms: [],
        marks: []
      });
    });

    const nodeMarks = graphData.edges.map(({from,to},i)=>mapPoint(layoutMap.get('e'+i+(from===to?'_1':''))));
    const centers = Array.from(surfaces.values());
    const minDistance = nearestSurfaceDistance(centers);
    // Leave room between the component disks and the nodes, especially inside a loop.
    let radius = Math.min(centers.length===1 ? 72 : 36, Math.min(width,height)*0.4);
    if (minDistance) radius = Math.min(radius,minDistance*0.36);
    for (const c of centers) {
      radius=Math.min(radius,(Math.min(c.x,width-c.x,c.y,height-c.y)-3)/1.1);
      nodeMarks.forEach((p,i)=>{
        const {from,to}=graphData.edges[i];
        radius=Math.min(radius,Math.hypot(p.x-c.x,p.y-c.y)*(from===to?0.34:0.6));
      });
    }
    radius = Math.max(6,radius);
    const tubeWidth = clamp(radius * 0.72, 6, 24);
    centers.forEach((surface) => {
      surface.radius = radius;
      surface.tubeWidth = tubeWidth;
      const radii = riemannNodeRadiiForSurface(surface);
      surface.coreNode = {
        x: surface.x,
        y: surface.y,
        radius: radii[0]
      };
    });

    const debugNodes = [];
    centers.forEach((surface) => addRiemannDebugNodes(debugNodes, [surface.coreNode]));
    graphData.edges.forEach((edge, edgeIndex) => {
      const from = surfaces.get(edge.from);
      const to = surfaces.get(edge.to);
      if (!from || !to) return;

      const node = nodeMarks[edgeIndex];
      if (edge.from === edge.to) {
        const vector = normalizeVector(node.x - from.x, node.y - from.y, 0, -1);
        const normal = { x: -vector.y, y: vector.x };
        const leftArm = createSurfaceLoopArm(from, node, vector, normal, 1, edgeIndex);
        const rightArm = createSurfaceLoopArm(from, node, vector, normal, -1, edgeIndex);
        from.arms.push(leftArm, rightArm);
        addRiemannDebugNodes(debugNodes, leftArm.controlNodes.slice(1));
        addRiemannDebugNodes(debugNodes, rightArm.controlNodes.slice(1));
        return;
      }

      const edgeVector = normalizeVector(to.x - from.x, to.y - from.y, 1, 0);
      const edgeArms = createSurfaceEdgeArms(from, to, node, edgeVector, edgeIndex);
      from.arms.push(edgeArms.from);
      to.arms.push(edgeArms.to);
      addRiemannDebugNodes(debugNodes, edgeArms.controlNodes);
    });

    graphData.legs.forEach((leg, index) => {
      const label = leg.label || halfEdgeDecorationValue(halfEdgeDecorationKey(leg)) || String(index + 1);
      surfaces.get(leg.vertex).marks.push(label);
    });

    return { surfaces, nodeMarks, debugNodes, radius, tubeWidth };
  }

  function drawRiemannSurfaceDomains(ctx, model) {
    const boundaryWidth = 2.4;
    orderedRiemannSurfaces(model).forEach((surface) => {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.fillStyle = GRAPH_COLOR;
      surface.arms.forEach((arm) => drawSurfaceArm(ctx, arm, 0));
      drawSurfaceBody(ctx, surface, surfaceCoreRadius(surface));
      ctx.fillStyle = '#d3e5df';
      surface.arms.forEach((arm) => drawSurfaceArm(ctx, arm, -boundaryWidth));
      drawSurfaceBody(ctx, surface, Math.max(0.1, surfaceCoreRadius(surface) - boundaryWidth));
      ctx.restore();
      drawRiemannSurfaceGenusForSurface(ctx, surface);
      drawRiemannSurfaceMarkedPointsForSurface(ctx, surface);
    });
  }

  function drawRiemannSurfaceGenus(ctx, model) {
    orderedRiemannSurfaces(model).forEach((surface) => {
      drawRiemannSurfaceGenusForSurface(ctx, surface);
    });
  }

  function drawRiemannSurfaceGenusForSurface(ctx, surface) {
    ctx.save();
    const coreRadius = surfaceCoreRadius(surface);
    const handles = surface.genus;
    if (handles<=3) {
      for(let i=0;i<handles;i++)
        drawRiemannSurfaceHole(ctx, surface.x+(i-(handles-1)/2)*coreRadius*0.55, surface.y, coreRadius);
    } else {
      ctx.font = `${Math.min(14,coreRadius*0.42)}px ${GRAPH_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = GRAPH_COLOR;
      ctx.fillText(`g=${surface.genus}`, surface.x, surface.y);
    }
    ctx.restore();
  }

  function drawRiemannSurfaceHole(ctx, x, y, coreRadius) {
    const halfWidth = Math.min(coreRadius * 0.16, 11);
    const extension = Math.min(coreRadius * 0.05, 4.5);
    const upperDepth = Math.min(coreRadius * 0.1, 5.5);
    const lowerDepth = Math.min(coreRadius * 0.2, 10);
    const upperLeft = { x: x - halfWidth, y };
    const upperRight = { x: x + halfWidth, y };
    const lowerLeft = { x: x - halfWidth - extension, y: y + upperDepth * 0.12 };
    const lowerRight = { x: x + halfWidth + extension, y: y + upperDepth * 0.12 };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(upperLeft.x, upperLeft.y);
    ctx.quadraticCurveTo(x, y - upperDepth, upperRight.x, upperRight.y);
    ctx.quadraticCurveTo(x + halfWidth + extension * 0.55, y + upperDepth * 0.12, lowerRight.x, lowerRight.y);
    ctx.quadraticCurveTo(x, y + lowerDepth, lowerLeft.x, lowerLeft.y);
    ctx.quadraticCurveTo(x - halfWidth - extension * 0.55, y + upperDepth * 0.12, upperLeft.x, upperLeft.y);
    ctx.closePath();
    ctx.fillStyle = '#fffdf8';
    ctx.fill();
    ctx.strokeStyle = GRAPH_COLOR;
    ctx.lineWidth = Math.min(2,coreRadius*0.09);
    ctx.stroke();
    ctx.restore();
  }

  function drawRiemannSurfaceDebugCircles(ctx, model) {
    if (!model.debugNodes || !model.debugNodes.length) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(37, 99, 235, 0.74)';
    ctx.fillStyle = 'rgba(37, 99, 235, 0.07)';
    ctx.lineWidth = 1.1;
    model.debugNodes.forEach((node) => {
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(node.x, node.y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawRiemannSurfaceDebugBezierCurves(ctx, model) {
    ctx.save();
    ctx.strokeStyle = 'rgba(30, 64, 175, 0.88)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    const edgeGroups = new Map();
    const loopGroups = new Map();

    orderedRiemannSurfaces(model).forEach((surface) => {
      surface.arms.forEach((arm) => {
        if (!arm.bezier) return;
        if (arm.kind === 'loop') {
          const key = arm.loopId == null ? `${arm.bezier.end.x},${arm.bezier.end.y}` : arm.loopId;
          if (!loopGroups.has(key)) loopGroups.set(key, []);
          loopGroups.get(key).push(arm);
        } else if (arm.kind === 'edge') {
          const key = arm.edgeId == null ? `${arm.bezier.end.x},${arm.bezier.end.y}` : arm.edgeId;
          if (!edgeGroups.has(key)) edgeGroups.set(key, []);
          edgeGroups.get(key).push(arm);
        } else {
          drawRiemannDebugBezierArm(ctx, arm);
        }
      });
    });

    loopGroups.forEach((arms) => {
      const first = arms.find((arm) => arm.side > 0) || arms[0];
      const second = arms.find((arm) => arm !== first);
      if (second) drawRiemannDebugBezierPair(ctx, first, second);
      else drawRiemannDebugBezierArm(ctx, first);
    });

    edgeGroups.forEach((arms) => {
      const first = arms.find((arm) => arm.edgeSide === 'from') || arms[0];
      const second = arms.find((arm) => arm !== first);
      if (second) drawRiemannDebugBezierPair(ctx, first, second);
      else drawRiemannDebugBezierArm(ctx, first);
    });
    ctx.restore();
  }

  function drawRiemannDebugBezierPair(ctx, first, second) {
    ctx.beginPath();
    ctx.moveTo(first.bezier.start.x, first.bezier.start.y);
    ctx.bezierCurveTo(
      first.bezier.controlA.x,
      first.bezier.controlA.y,
      first.bezier.controlB.x,
      first.bezier.controlB.y,
      first.bezier.end.x,
      first.bezier.end.y
    );
    ctx.bezierCurveTo(
      second.bezier.controlB.x,
      second.bezier.controlB.y,
      second.bezier.controlA.x,
      second.bezier.controlA.y,
      second.bezier.start.x,
      second.bezier.start.y
    );
    ctx.stroke();
  }

  function drawRiemannDebugBezierArm(ctx, arm) {
    ctx.beginPath();
    ctx.moveTo(arm.bezier.start.x, arm.bezier.start.y);
    ctx.bezierCurveTo(
      arm.bezier.controlA.x,
      arm.bezier.controlA.y,
      arm.bezier.controlB.x,
      arm.bezier.controlB.y,
      arm.bezier.end.x,
      arm.bezier.end.y
    );
    ctx.stroke();
  }

  function drawRiemannSurfaceNodes(ctx, model) {
    ctx.save();
    ctx.strokeStyle = GRAPH_COLOR;
    ctx.fillStyle = '#fffdf8';
    ctx.lineWidth = 1.8;
    model.nodeMarks.forEach((mark) => {
      circle(ctx, mark.x, mark.y, Math.min(5,model.radius*0.35));
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawRiemannSurfaceMarkedPointsForSurface(ctx, surface) {
    ctx.save();
    ctx.fillStyle = GRAPH_COLOR;
    // Place point/number pairs in two rows, leaving the middle strip for handles.
    const n=surface.marks.length, r=surfaceCoreRadius(surface);
    const columns=Math.ceil(n/2), size=Math.min(1,r/Math.max(32,14*columns));
    surface.marks.forEach((label,i)=>{
      const count=i<columns?columns:n-columns;
      const x=surface.x+((i%columns)-(count-1)/2)*r*1.8/columns;
      const y=surface.y+(n===1&&!surface.genus?0:i<columns?-0.46:0.46)*r;
      const inward = x > surface.x ? -size : size;
      drawSurfacePoint(ctx,x-6*inward,y,4.2*size);
      drawPlainTextLabel(ctx,x+7*inward,y,label,GRAPH_COLOR,17*size,'center',GRAPH_FONT);
    });
    ctx.restore();
  }

  function orderedRiemannSurfaces(model) {
    const surfaces = Array.from(model.surfaces.values());
    if (state.selectedRiemannVertex == null) return surfaces;
    return surfaces.sort((left, right) => {
      if (left.vertexIndex === state.selectedRiemannVertex) return -1;
      if (right.vertexIndex === state.selectedRiemannVertex) return 1;
      return 0;
    });
  }

  function handleRiemannSurfacePointerDown(event) {
    if (!state.showRiemannSurfaceCanvas || !state.riemannSurfaceModel || !state.dualGraphData || !refs.riemannSurfaceCanvas) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const canvas = refs.riemannSurfaceCanvas;
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * canvas.width / rect.width;
    const y = (event.clientY - rect.top) * canvas.height / rect.height;
    const hit = hitRiemannSurfaceComponent(state.riemannSurfaceModel, x, y, pointerHitRadius(event, 4, 18));
    state.selectedRiemannVertex = hit;
    if (state.showRiemannSurfaceCanvas) renderRiemannSurfaceVisualization(state.dualGraphData);
    event.preventDefault();
  }

  function hitRiemannSurfaceComponent(model, x, y, hitPadding = 4) {
    const surfaces = orderedRiemannSurfaces(model).slice().reverse();
    for (const surface of surfaces) {
      const bodyHit = Math.hypot(x - surface.x, y - surface.y) <= surfaceCoreRadius(surface) + Math.max(0, hitPadding - 4);
      if (bodyHit) return surface.vertexIndex;
      for (const arm of surface.arms) {
        if ((arm.nodes || []).some((node) => Math.hypot(x - node.x, y - node.y) <= node.radius + hitPadding)) {
          return surface.vertexIndex;
        }
      }
    }
    return null;
  }

  function createSurfaceArm(surface, target, tangentVector = null) {
    const vector = normalizeVector(target.x - surface.x, target.y - surface.y, 1, 0);
    const tangent = tangentVector
      ? normalizeVector(tangentVector.x, tangentVector.y, vector.x, vector.y)
      : vector;
    const distance = Math.hypot(target.x - surface.x, target.y - surface.y);
    const radii = riemannNodeRadiiForSurface(surface);
    const start = {
      x: surface.x,
      y: surface.y
    };
    const end = {
      x: target.x,
      y: target.y
    };
    const startControlDistance = Math.max(surface.radius * 0.65, distance * 0.3);
    const endControlDistance = Math.max(surface.tubeWidth * 1.15, distance * 0.24);
    const startControl = {
      x: start.x + vector.x * startControlDistance,
      y: start.y + vector.y * startControlDistance
    };
    const endControl = {
      x: end.x - tangent.x * endControlDistance,
      y: end.y - tangent.y * endControlDistance
    };
    const controlNodes = sampleSurfaceArmNodes(start, startControl, endControl, end, radii);
    shapeIntermediateNodeRadii(controlNodes);
    return {
      x: target.x,
      y: target.y,
      tangent,
      controlNodes,
      nodes: controlNodes.slice(0, -1)
    };
  }

  function createSurfaceLoopArm(surface, node, direction, normal, side, loopId = null) {
    const distance = Math.hypot(node.x - surface.x, node.y - surface.y);
    const bow = Math.max(surface.radius * 0.82, distance * 0.24);
    const radii = riemannNodeRadiiForSurface(surface);
    const start = {
      x: surface.x,
      y: surface.y
    };
    const startControl = {
      x: surface.x + direction.x * Math.max(surface.radius * 0.8, distance * 0.28) + normal.x * side * bow,
      y: surface.y + direction.y * Math.max(surface.radius * 0.8, distance * 0.28) + normal.y * side * bow
    };
    const nodeTangentDistance = Math.max(surface.tubeWidth * 1.25, distance * 0.22);
    const endControl = {
      x: node.x + normal.x * side * nodeTangentDistance,
      y: node.y + normal.y * side * nodeTangentDistance
    };
    const controlNodes = sampleSurfaceArmNodes(start, startControl, endControl, node, radii, riemannNodeParameters(22));
    shapeIntermediateNodeRadii(controlNodes);
    shapeLoopTangentNode(controlNodes, start, startControl, endControl, node);
    return {
      kind: 'loop',
      loopId,
      side,
      x: node.x,
      y: node.y,
      tangent: direction,
      bezier: {
        start,
        controlA: startControl,
        controlB: endControl,
        end: node
      },
      controlNodes,
      nodes: controlNodes.slice(0, -1)
    };
  }

  function createSurfaceEdgeArms(from, to, node, edgeVector, edgeId = null) {
    const edgeDir = normalizeVector(edgeVector.x, edgeVector.y, to.x - from.x, to.y - from.y);
    const fromDir = normalizeVector(node.x - from.x, node.y - from.y, edgeDir.x, edgeDir.y);
    const toDir = normalizeVector(node.x - to.x, node.y - to.y, -edgeDir.x, -edgeDir.y);
    const fromRadii = riemannNodeRadiiForSurface(from);
    const toRadii = riemannNodeRadiiForSurface(to);
    const middleRadius = Math.min(fromRadii[6], toRadii[6]);
    const fromArmRadii = [fromRadii[0], fromRadii[1], fromRadii[2], fromRadii[3], fromRadii[4], 1, middleRadius];
    const toArmRadii = [toRadii[0], toRadii[1], toRadii[2], toRadii[3], toRadii[4], 1, middleRadius];
    const fromStart = {
      x: from.x,
      y: from.y
    };
    const toStart = {
      x: to.x,
      y: to.y
    };
    const fromDistance = Math.max(Math.hypot(node.x - fromStart.x, node.y - fromStart.y), 1);
    const toDistance = Math.max(Math.hypot(node.x - toStart.x, node.y - toStart.y), 1);
    const fromNodeHandle = Math.max(from.radius * 0.7, fromDistance * 0.26);
    const toNodeHandle = Math.max(to.radius * 0.7, toDistance * 0.26);
    const fromControls = {
      a: {
        x: fromStart.x + fromDir.x * Math.max(from.radius * 0.72, fromDistance * 0.34),
        y: fromStart.y + fromDir.y * Math.max(from.radius * 0.72, fromDistance * 0.34)
      },
      b: {
        x: node.x - edgeDir.x * fromNodeHandle,
        y: node.y - edgeDir.y * fromNodeHandle
      }
    };
    const toControls = {
      a: {
        x: toStart.x + toDir.x * Math.max(to.radius * 0.72, toDistance * 0.34),
        y: toStart.y + toDir.y * Math.max(to.radius * 0.72, toDistance * 0.34)
      },
      b: {
        x: node.x + edgeDir.x * toNodeHandle,
        y: node.y + edgeDir.y * toNodeHandle
      }
    };

    const fromNodes = sampleSurfaceArmNodes(fromStart, fromControls.a, fromControls.b, node, fromArmRadii, riemannNodeParameters(6));
    const toNodes = sampleSurfaceArmNodes(toStart, toControls.a, toControls.b, node, toArmRadii, riemannNodeParameters(6));
    shapeIntermediateNodeRadii(fromNodes);
    shapeIntermediateNodeRadii(toNodes);
    const controlNodes = [
      ...fromNodes.slice(1),
      ...toNodes.slice(1, -1).reverse()
    ];

    return {
      controlNodes,
      from: {
        kind: 'edge',
        edgeId,
        edgeSide: 'from',
        x: node.x,
        y: node.y,
        tangent: edgeDir,
        controlNodeCount: 6,
        bezier: {
          start: fromStart,
          controlA: fromControls.a,
          controlB: fromControls.b,
          end: node
        },
        controlNodes,
        nodes: fromNodes.slice(0, -1)
      },
      to: {
        kind: 'edge',
        edgeId,
        edgeSide: 'to',
        x: node.x,
        y: node.y,
        tangent: { x: -edgeDir.x, y: -edgeDir.y },
        controlNodeCount: 6,
        bezier: {
          start: toStart,
          controlA: toControls.a,
          controlB: toControls.b,
          end: node
        },
        controlNodes,
        nodes: toNodes.slice(0, -1)
      }
    };
  }

  function shapeIntermediateNodeRadii(nodes) {
    if (nodes.length < 2) return;
    const node = nodes[nodes.length - 1];
    let passIndex = nodes.length - 2;
    for (let index = nodes.length - 2; index > 0; index -= 1) {
      if ((nodes[index].t || 0) < 1 - 0.0001) {
        passIndex = index;
        break;
      }
    }
    const passNode = nodes[passIndex];
    passNode.radius = Math.max(0.1, Math.hypot(node.x - passNode.x, node.y - passNode.y));
    for (let index = 1; index < passIndex; index += 1) {
      nodes[index].radius = (((passIndex - index) * nodes[0].radius) + (index * passNode.radius)) / passIndex;
    }
    for (let index = passIndex + 1; index < nodes.length - 1; index += 1) {
      nodes[index].radius = passNode.radius;
    }
  }

  function shapeLoopTangentNode(nodes, start, controlA, controlB, end) {
    if (nodes.length <= RIEMANN_LOOP_FINAL_INDEX || !nodes[RIEMANN_LOOP_PASS_INDEX]) return;
    const passNode = nodes[RIEMANN_LOOP_PASS_INDEX];
    const finalNode = nodes[RIEMANN_LOOP_FINAL_INDEX];
    const currentDx = passNode.x - finalNode.x;
    const currentDy = passNode.y - finalNode.y;
    const currentDistance = Math.hypot(currentDx, currentDy);
    const currentRadius = passNode.radius;
    const derivative = cubicDerivative(start, controlA, controlB, end, 1);
    const fallbackTangent = normalizeVector(finalNode.x - passNode.x, finalNode.y - passNode.y, 1, 0);
    const tangent = normalizeVector(derivative.x, derivative.y, fallbackTangent.x, fallbackTangent.y);
    const side = (currentDx * tangent.x) + (currentDy * tangent.y) < 0 ? -1 : 1;
    const scale = normalizeRiemannLoopTangentScaleInput(state.riemannLoopTangentScale);
    passNode.x = finalNode.x + (tangent.x * side * currentDistance * scale);
    passNode.y = finalNode.y + (tangent.y * side * currentDistance * scale);
    passNode.radius = Math.max(0.1, currentRadius * scale);
    for (let index = 1; index < RIEMANN_LOOP_PASS_INDEX; index += 1) {
      nodes[index].radius = (((RIEMANN_LOOP_PASS_INDEX - index) * nodes[0].radius) + (index * passNode.radius)) / RIEMANN_LOOP_PASS_INDEX;
    }
  }

  function sampleSurfaceArmNodes(start, controlA, controlB, end, radii, parameters = riemannNodeParameters(6)) {
    return parameters.map((t, step) => {
      const point = cubicPoint(start, controlA, controlB, end, t);
      const radiusIndex = Math.min(Math.round(t * (radii.length - 1)), radii.length - 1);
      return {
        x: point.x,
        y: point.y,
        radius: radii[radiusIndex],
        t
      };
    });
  }

  function addRiemannDebugNodes(target, nodes) {
    (nodes || []).forEach((node, index) => {
      target.push({
        x: node.x,
        y: node.y,
        radius: node.radius,
        index
      });
    });
  }

  function riemannNodeRadiiForSurface(surface) {
    return DEFAULT_RIEMANN_NODE_RADII.map((fallback, index) => {
      const scale = normalizeRiemannNodeRadiusInput(state.riemannNodeRadii[index], fallback);
      return clamp(surface.radius * scale, 2.6, surface.radius * 1.18);
    });
  }

  function riemannNodeParameters(finalIndex = 6) {
    if (finalIndex === RIEMANN_LOOP_FINAL_INDEX) {
      normalizeRiemannLoopNodePositions();
      const passT = DEFAULT_RIEMANN_NODE_POSITIONS[5];
      return state.riemannLoopNodePositions.map((position, index) => {
        if (index === 0) return 0;
        if (index >= RIEMANN_LOOP_PASS_INDEX) return index === RIEMANN_LOOP_PASS_INDEX ? passT : 1;
        return passT * normalizeRiemannLoopNodePositionInput(position, DEFAULT_RIEMANN_LOOP_NODE_POSITIONS[index]);
      });
    }
    return DEFAULT_RIEMANN_NODE_POSITIONS.slice();
  }

  function surfaceCoreRadius(surface) {
    return surface.coreNode ? surface.coreNode.radius : surface.radius;
  }

  function normalizeRiemannNodeRadiusInput(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return clamp(number, 0.08, 1.1);
  }

  function normalizeRiemannLoopNodePositionInput(value, fallback) {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    return clamp(number, RIEMANN_LOOP_NODE_POSITION_GAP, 1 - RIEMANN_LOOP_NODE_POSITION_GAP);
  }

  function normalizeRiemannLoopTangentScaleInput(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_RIEMANN_LOOP_TANGENT_SCALE;
    return clamp(number, 0, 1);
  }

  function normalizeRiemannLoopNodePositions() {
    for (let index = 1; index < RIEMANN_LOOP_PASS_INDEX; index += 1) {
      const min = index === 1 ? RIEMANN_LOOP_NODE_POSITION_GAP : state.riemannLoopNodePositions[index - 1] + RIEMANN_LOOP_NODE_POSITION_GAP;
      const max = 1 - ((RIEMANN_LOOP_PASS_INDEX - index) * RIEMANN_LOOP_NODE_POSITION_GAP);
      state.riemannLoopNodePositions[index] = clamp(
        normalizeRiemannLoopNodePositionInput(state.riemannLoopNodePositions[index], DEFAULT_RIEMANN_LOOP_NODE_POSITIONS[index]),
        min,
        max
      );
    }
    state.riemannLoopNodePositions[0] = 0;
    state.riemannLoopNodePositions[RIEMANN_LOOP_PASS_INDEX] = 1;
    state.riemannLoopNodePositions[RIEMANN_LOOP_FINAL_INDEX] = 1;
  }

  function drawSurfaceArm(ctx, arm, outline) {
    const nodes = (arm.nodes || []).map((node) => ({
      x: node.x,
      y: node.y,
      radius: Math.max(0.1, node.radius + outline)
    }));
    if (!nodes.length) return;

    for (let index = 0; index + 1 < nodes.length; index += 1) {
      drawCircleConvexHull(ctx, nodes[index], nodes[index + 1]);
    }
    nodes.forEach((node) => {
      drawSurfacePoint(ctx, node.x, node.y, node.radius);
    });
  }

  function drawCircleConvexHull(ctx, left, right) {
    const tangents = externalCircleTangents(left, right);
    if (!tangents) return;
    ctx.beginPath();
    ctx.moveTo(tangents[0].left.x, tangents[0].left.y);
    ctx.lineTo(tangents[0].right.x, tangents[0].right.y);
    ctx.lineTo(tangents[1].right.x, tangents[1].right.y);
    ctx.lineTo(tangents[1].left.x, tangents[1].left.y);
    ctx.closePath();
    ctx.fill();
  }

  function externalCircleTangents(left, right) {
    const dx = right.x - left.x;
    const dy = right.y - left.y;
    const distanceSquared = (dx * dx) + (dy * dy);
    if (distanceSquared < 0.001) return null;
    const radiusDelta = left.radius - right.radius;
    const tangentSquared = distanceSquared - (radiusDelta * radiusDelta);
    if (tangentSquared <= 0.001) return null;
    const tangentDistance = Math.sqrt(tangentSquared);
    return [1, -1].map((side) => {
      const normalX = ((dx * radiusDelta) - (side * dy * tangentDistance)) / distanceSquared;
      const normalY = ((dy * radiusDelta) + (side * dx * tangentDistance)) / distanceSquared;
      return {
        left: {
          x: left.x + (normalX * left.radius),
          y: left.y + (normalY * left.radius)
        },
        right: {
          x: right.x + (normalX * right.radius),
          y: right.y + (normalY * right.radius)
        }
      };
    });
  }

  function drawSurfaceBody(ctx, surface, radius) {
    ctx.beginPath();
    ctx.arc(surface.x, surface.y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function cubicPoint(start, controlA, controlB, end, t) {
    const inv = 1 - t;
    const aa = inv * inv * inv;
    const ab = 3 * inv * inv * t;
    const bb = 3 * inv * t * t;
    const cc = t * t * t;
    return {
      x: start.x * aa + controlA.x * ab + controlB.x * bb + end.x * cc,
      y: start.y * aa + controlA.y * ab + controlB.y * bb + end.y * cc
    };
  }

  function cubicDerivative(start, controlA, controlB, end, t) {
    const inv = 1 - t;
    return {
      x: (3 * inv * inv * (controlA.x - start.x)) + (6 * inv * t * (controlB.x - controlA.x)) + (3 * t * t * (end.x - controlB.x)),
      y: (3 * inv * inv * (controlA.y - start.y)) + (6 * inv * t * (controlB.y - controlA.y)) + (3 * t * t * (end.y - controlB.y))
    };
  }

  function pointBounds(points) {
    if (!points.length) return { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    return points.reduce((bounds, point) => ({
      minX: Math.min(bounds.minX, point.x),
      maxX: Math.max(bounds.maxX, point.x),
      minY: Math.min(bounds.minY, point.y),
      maxY: Math.max(bounds.maxY, point.y)
    }), {
      minX: points[0].x,
      maxX: points[0].x,
      minY: points[0].y,
      maxY: points[0].y
    });
  }

  function nearestSurfaceDistance(surfaces) {
    if (surfaces.length < 2) return 0;
    let best = Infinity;
    for (let left = 0; left < surfaces.length; left += 1) {
      for (let right = left + 1; right < surfaces.length; right += 1) {
        best = Math.min(best, Math.hypot(surfaces[left].x - surfaces[right].x, surfaces[left].y - surfaces[right].y));
      }
    }
    return Number.isFinite(best) ? best : 0;
  }

  function normalizeVector(dx, dy, fallbackX, fallbackY) {
    const length = Math.hypot(dx, dy);
    if (length < 0.001) return { x: fallbackX, y: fallbackY };
    return { x: dx / length, y: dy / length };
  }

  function drawSurfacePoint(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function calculateGraphLayout(graphData, width, height, method = 'force', mini = false, options = state.graphOptions) {
    // Initialize layout with virtual nodes for edges and loops
    const padding = 40;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = !mini && method==='force' ? Math.max(40,80*graphData.vertices.length/(2*Math.PI)) : Math.min(width,height)/2-padding;

    const nodes = [];
    const nodeMap = new Map();
    const layoutMethod = normalizeDualGraphLayoutMethod(method);
    const vertexPositions = initialDualGraphVertexPositions(graphData, width, height, mini ? 0 : padding, layoutMethod);

    // Add vertex nodes
    graphData.vertices.forEach((vertex, i) => {
      const angle = (2 * Math.PI * i) / graphData.vertices.length - (graphData.vertices.length === 2 ? 0 : Math.PI / 2);
      const initial = vertexPositions.get(vertex.index) || {
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle)
      };
      const node = {
        id: `v${vertex.index}`,
        type: 'vertex',
        vertexIndex: vertex.index,
        x: initial.x,
        y: initial.y,
        vx: 0,
        vy: 0,
        fixed: false
      };
      nodes.push(node);
      nodeMap.set(node.id, node);
    });

    // Share the largest free sector at each vertex between its loops and marked legs.
    const freeAngle = new Map(), turn = 2 * Math.PI, totals=stableGraphVertexPairCounts(graphData);
    const counts = new Map();
    for (const {vertex} of graphData.legs) counts.set(vertex,(counts.get(vertex)||0)+1);
    for (const [index,neighbors] of dualGraphVertexAdjacency(graphData)) {
      const count=(counts.get(index)||0)+(totals.get(stableGraphVertexPairKey(index,index))||0);
      if (!count) continue;
      const v=nodeMap.get('v'+index);
      const rays=Array.from(neighbors,j=>{
        const u=nodeMap.get('v'+j);
        return Math.atan2(u.y-v.y,u.x-v.x);
      }).sort((a,b)=>a-b);
      let start=0, gap=rays.length?0:turn;
      rays.forEach((angle,i)=>{
        const size=(rays[i+1]??rays[0]+turn)-angle;
        if(size>gap){start=angle;gap=size;}
      });
      const step=gap/(count+(rays.length?1:0));
      let i=rays.length?1:0;
      freeAngle.set(index,()=>start+step*i++);
    }

    // Add virtual nodes for edges with offset for multiple edges
    const parallel = new Map();
    graphData.edges.forEach((edge, i) => {
      const fromNode = nodeMap.get(`v${edge.from}`);
      const toNode = nodeMap.get(`v${edge.to}`);
      if (!fromNode || !toNode) return;

      // Track multiple edges between same vertices
      const key = stableGraphVertexPairKey(edge.from,edge.to);
      if (!parallel.has(key)) parallel.set(key, []);
      const count = parallel.get(key).push(i) - 1;

      if (edge.from === edge.to) {
        const loopHandles = initialLoopHandlePositions(fromNode, freeAngle.get(edge.from)());
        loopHandles.forEach((position, j) => {
          const node = {
            id: `e${i}_${j}`,
            type: 'edge',
            edgeIndex: i,
            loopPart: j,
            from: edge.from,
            to: edge.to,
            x: position.x,
            y: position.y,
            vx: 0,
            vy: 0,
            fixed: false
          };
          nodes.push(node);
          nodeMap.set(node.id, node);
        });
      } else {
        // Regular edge: single virtual node with offset for multiples
        const midX = (fromNode.x + toNode.x) / 2;
        const midY = (fromNode.y + toNode.y) / 2;

        const dx = toNode.x - fromNode.x;
        const dy = toNode.y - fromNode.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const total = totals.get(key);
        const offset = (count - (total-1)/2) * 25 * (edge.from>edge.to ? -1 : 1);

        const node = {
          id: `e${i}`,
          type: 'edge',
          edgeIndex: i,
          from: edge.from,
          to: edge.to,
          x: midX + perpX * offset,
          y: midY + perpY * offset,
          vx: 0,
          vy: 0,
          fixed: false
        };
        nodes.push(node);
        nodeMap.set(node.id, node);
      }
    });

    graphData.legs.forEach((leg, i) => {
      const fromNode = nodeMap.get(`v${leg.vertex}`);
      if (!fromNode) return;

      const angle = freeAngle.get(leg.vertex)();
      const dist = 50;
      const node = {
        id: `l${i}`,
        type: 'leg',
        legIndex: i,
        vertex: leg.vertex,
        x: fromNode.x + Math.cos(angle) * dist,
        y: fromNode.y + Math.sin(angle) * dist,
        vx: 0,
        vy: 0,
        fixed: false
      };
      nodes.push(node);
      nodeMap.set(node.id, node);
    });

    const layout = { nodes, nodeMap, width, height, scale: 1, parallel:[...parallel.values()].filter(g=>g.length>1 && graphData.edges[g[0]].from!==graphData.edges[g[0]].to), method: layoutMethod };
    if (!mini && layoutMethod === 'force') settleGraph(layout, graphData, options);
    if (!mini && layoutMethod === 'shell') fitGraph(layout,width,height);
    if (layoutMethod === 'spectral' || layoutMethod === 'kamada-kawai') {
      compactGraphLayout(layout, COMPACT_DUAL_GRAPH_LAYOUT_SCALE);
    }
    return layout;
  }

  function initialLoopHandlePositions(vertexNode, angle) {
    const sideLength = 46;
    const baseAngle = angle - Math.PI / 6;
    const nextAngle = angle + Math.PI / 6;
    const a = {
      x: Math.cos(baseAngle) * sideLength,
      y: Math.sin(baseAngle) * sideLength
    };
    const b = {
      x: Math.cos(nextAngle) * sideLength,
      y: Math.sin(nextAngle) * sideLength
    };

    return [
      { x: vertexNode.x + a.x, y: vertexNode.y + a.y },
      { x: vertexNode.x + a.x + b.x, y: vertexNode.y + a.y + b.y },
      { x: vertexNode.x + b.x, y: vertexNode.y + b.y }
    ];
  }

  function initialDualGraphVertexPositions(graphData, width, height, padding, method = 'force') {
    const layoutMethod = normalizeDualGraphLayoutMethod(method);
    // Three collinear shell vertices can put the closing edge through the middle vertex.
    if (layoutMethod === 'shell' && graphData.vertices.length===3) return new Map();
    if (layoutMethod === 'shell') return shellDualGraphVertexPositions(graphData, width, height, padding);
    if (layoutMethod === 'spectral') return spectralDualGraphVertexPositions(graphData, width, height, padding);
    if (layoutMethod === 'kamada-kawai') return kamadaKawaiDualGraphVertexPositions(graphData, width, height, padding);

    const positions = new Map();
    if (!geometry || !Array.isArray(geometry.cells) || !graphData.vertices.length) return positions;

    const samples = graphData.vertices
      .map((vertex) => {
        const sourceIndex = vertex.sourceIndex;
        const cell = geometry.cells[sourceIndex];
        return cell ? { index: vertex.index, x: cell.x, y: cell.y } : null;
      })
      .filter(Boolean);
    if (!samples.length) return positions;

    if (samples.length === 1) {
      positions.set(samples[0].index, { x: width / 2, y: height / 2 });
      return positions;
    }

    const minX = Math.min(...samples.map((sample) => sample.x));
    const maxX = Math.max(...samples.map((sample) => sample.x));
    const minY = Math.min(...samples.map((sample) => sample.y));
    const maxY = Math.max(...samples.map((sample) => sample.y));
    const sourceWidth = Math.max(maxX - minX, 1);
    const sourceHeight = Math.max(maxY - minY, 1);
    const targetWidth = Math.max(width - (padding * 2), 1);
    const targetHeight = Math.max(height - (padding * 2), 1);
    const scale = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
    const sourceCenterX = (minX + maxX) / 2;
    const sourceCenterY = (minY + maxY) / 2;
    const targetCenterX = width / 2;
    const targetCenterY = height / 2;

    samples.forEach((sample) => {
      positions.set(sample.index, {
        x: clamp(targetCenterX + ((sample.x - sourceCenterX) * scale), padding, width - padding),
        y: clamp(targetCenterY + ((sample.y - sourceCenterY) * scale), padding, height - padding)
      });
    });

    return positions;
  }

  function shellDualGraphVertexPositions(graphData, width, height, padding) {
    const positions = new Map();
    const vertices = graphData.vertices.map((vertex) => vertex.index);
    if (!vertices.length) return positions;

    const centerX = width / 2;
    const centerY = height / 2;
    if (vertices.length === 1) {
      positions.set(vertices[0], { x: centerX, y: centerY });
      return positions;
    }

    const adjacency = dualGraphVertexAdjacency(graphData);
    const root = vertices
      .map((index) => ({ index, degree: (adjacency.get(index) || new Set()).size }))
      .sort((left, right) => right.degree - left.degree || left.index - right.index)[0].index;
    const distances = dualGraphShortestDistancesFrom(root, vertices, adjacency);
    const shells = new Map();
    vertices.forEach((index) => {
      const distance = Number.isFinite(distances.get(index)) ? distances.get(index) : 0;
      if (!shells.has(distance)) shells.set(distance, []);
      shells.get(distance).push(index);
    });

    const orderedShells = Array.from(shells.entries()).sort((left, right) => left[0] - right[0]);
    const usableRadius = Math.max(Math.min(width, height) / 2 - padding, 1);
    const shellGap = usableRadius / Math.max(orderedShells.length, 1);
    orderedShells.forEach(([distance, members], shellIndex) => {
      members.sort((left, right) => left - right);
      if (distance === 0 && members.length === 1) {
        positions.set(members[0], { x: centerX, y: centerY });
        return;
      }
      const shellRadius = clamp(shellGap * Math.max(shellIndex, 1), 18, usableRadius);
      members.forEach((index, memberIndex) => {
        const angle = (Math.PI * -0.5) + (Math.PI * 2 * memberIndex / members.length);
        positions.set(index, {
          x: centerX + Math.cos(angle) * shellRadius,
          y: centerY + Math.sin(angle) * shellRadius
        });
      });
    });
    return positions;
  }

  function spectralDualGraphVertexPositions(graphData, width, height, padding) {
    const positions = new Map();
    const vertices = graphData.vertices.map((vertex) => vertex.index);
    if (!vertices.length) return positions;
    if (vertices.length === 1) {
      positions.set(vertices[0], { x: width / 2, y: height / 2 });
      return positions;
    }

    const matrix = dualGraphLaplacianMatrix(graphData, vertices);
    const eig = jacobiSymmetricEigen(matrix);
    const order = eig.values
      .map((value, index) => ({ value, index }))
      .sort((left, right) => left.value - right.value);
    const xVector = eig.vectors.map((row) => row[order[Math.min(1, order.length - 1)].index]);
    const yVector = eig.vectors.map((row) => row[order[Math.min(2, order.length - 1)].index]);
    const mapped = mapNormalizedCoordinates(vertices, xVector, yVector, width, height, padding);
    mapped.forEach((position, index) => positions.set(index, position));
    return positions;
  }

  function kamadaKawaiDualGraphVertexPositions(graphData, width, height, padding) {
    const vertices = graphData.vertices.map((vertex) => vertex.index);
    const positions = spectralDualGraphVertexPositions(graphData, width, height, padding);
    if (vertices.length <= 2) return positions;

    const adjacency = dualGraphVertexAdjacency(graphData);
    const distances = dualGraphAllPairsDistances(vertices, adjacency);
    const usable = Math.max(Math.min(width, height) - (padding * 2), 1);
    const idealScale = usable / Math.max(1, graphDiameter(distances));
    const entries = vertices.map((index) => ({
      index,
      x: (positions.get(index) || { x: width / 2 }).x,
      y: (positions.get(index) || { y: height / 2 }).y
    }));
    const n = entries.length;
    const maxIterations = Math.min(500, Math.max(120, n * n * 10));
    const step = 0.09;

    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      const forces = Array.from({ length: n }, () => ({ x: 0, y: 0 }));
      let maxForce = 0;
      for (let i = 0; i < n; i += 1) {
        for (let j = i + 1; j < n; j += 1) {
          const distance = distances[i][j];
          if (!Number.isFinite(distance) || distance <= 0) continue;
          const dx = entries[j].x - entries[i].x;
          const dy = entries[j].y - entries[i].y;
          const length = Math.hypot(dx, dy) || 0.0001;
          const ideal = idealScale * distance;
          const spring = 1 / (distance * distance);
          const force = spring * (length - ideal);
          const fx = (dx / length) * force;
          const fy = (dy / length) * force;
          forces[i].x += fx;
          forces[i].y += fy;
          forces[j].x -= fx;
          forces[j].y -= fy;
        }
      }

      for (let i = 0; i < n; i += 1) {
        const magnitude = Math.hypot(forces[i].x, forces[i].y);
        maxForce = Math.max(maxForce, magnitude);
        entries[i].x = clamp(entries[i].x + forces[i].x * step, padding, width - padding);
        entries[i].y = clamp(entries[i].y + forces[i].y * step, padding, height - padding);
      }
      if (maxForce < 0.01) break;
    }

    const fitted = fitPositionsToCanvas(entries, width, height, padding);
    fitted.forEach((position, index) => positions.set(index, position));
    return positions;
  }

  function dualGraphVertexAdjacency(graphData) {
    const adjacency = new Map();
    graphData.vertices.forEach((vertex) => adjacency.set(vertex.index, new Set()));
    graphData.edges.forEach((edge) => {
      if (!adjacency.has(edge.from) || !adjacency.has(edge.to) || edge.from === edge.to) return;
      adjacency.get(edge.from).add(edge.to);
      adjacency.get(edge.to).add(edge.from);
    });
    return adjacency;
  }

  function dualGraphShortestDistancesFrom(root, vertices, adjacency) {
    const distances = new Map(vertices.map((index) => [index, Infinity]));
    if (!distances.has(root)) return distances;
    distances.set(root, 0);
    const queue = [root];
    for (let head = 0; head < queue.length; head += 1) {
      const current = queue[head];
      const nextDistance = distances.get(current) + 1;
      (adjacency.get(current) || new Set()).forEach((next) => {
        if (nextDistance >= distances.get(next)) return;
        distances.set(next, nextDistance);
        queue.push(next);
      });
    }
    return distances;
  }

  function dualGraphAllPairsDistances(vertices, adjacency) {
    const raw = vertices.map((index) => dualGraphShortestDistancesFrom(index, vertices, adjacency));
    return raw.map((row) => vertices.map((index) => row.get(index)));
  }

  function graphDiameter(distances) {
    let diameter = 1;
    distances.forEach((row) => {
      row.forEach((distance) => {
        if (Number.isFinite(distance)) diameter = Math.max(diameter, distance);
      });
    });
    return diameter;
  }

  function dualGraphLaplacianMatrix(graphData, vertices) {
    const n = vertices.length;
    const indexMap = new Map(vertices.map((index, position) => [index, position]));
    const matrix = Array.from({ length: n }, () => Array(n).fill(0));
    graphData.edges.forEach((edge) => {
      if (edge.from === edge.to) return;
      const from = indexMap.get(edge.from);
      const to = indexMap.get(edge.to);
      if (from == null || to == null) return;
      matrix[from][from] += 1;
      matrix[to][to] += 1;
      matrix[from][to] -= 1;
      matrix[to][from] -= 1;
    });
    return matrix;
  }

  function jacobiSymmetricEigen(matrix) {
    const n = matrix.length;
    const a = matrix.map((row) => row.slice());
    const vectors = Array.from({ length: n }, (_, row) => (
      Array.from({ length: n }, (_, col) => row === col ? 1 : 0)
    ));
    if (n <= 1) return { values: a.map((row, index) => row[index] || 0), vectors };

    const maxIterations = Math.min(1200, Math.max(40, n * n * 2));
    for (let iteration = 0; iteration < maxIterations; iteration += 1) {
      let p = 0;
      let q = 1;
      let max = Math.abs(a[p][q]);
      for (let row = 0; row < n; row += 1) {
        for (let col = row + 1; col < n; col += 1) {
          const value = Math.abs(a[row][col]);
          if (value > max) {
            max = value;
            p = row;
            q = col;
          }
        }
      }
      if (max < 1e-9) break;

      const app = a[p][p];
      const aqq = a[q][q];
      const apq = a[p][q];
      const angle = 0.5 * Math.atan2(2 * apq, aqq - app);
      const c = Math.cos(angle);
      const s = Math.sin(angle);

      for (let row = 0; row < n; row += 1) {
        if (row === p || row === q) continue;
        const arp = a[row][p];
        const arq = a[row][q];
        a[row][p] = (c * arp) - (s * arq);
        a[p][row] = a[row][p];
        a[row][q] = (s * arp) + (c * arq);
        a[q][row] = a[row][q];
      }

      a[p][p] = (c * c * app) - (2 * s * c * apq) + (s * s * aqq);
      a[q][q] = (s * s * app) + (2 * s * c * apq) + (c * c * aqq);
      a[p][q] = 0;
      a[q][p] = 0;

      for (let row = 0; row < n; row += 1) {
        const vrp = vectors[row][p];
        const vrq = vectors[row][q];
        vectors[row][p] = (c * vrp) - (s * vrq);
        vectors[row][q] = (s * vrp) + (c * vrq);
      }
    }

    return {
      values: a.map((row, index) => row[index]),
      vectors
    };
  }

  function mapNormalizedCoordinates(vertices, xs, ys, width, height, padding) {
    const fallbackRadius = Math.max(Math.min(width, height) / 2 - padding, 1);
    if (!hasCoordinateSpread(xs) || !hasCoordinateSpread(ys)) {
      return new Map(vertices.map((index, i) => {
        const angle = (Math.PI * -0.5) + (Math.PI * 2 * i / vertices.length);
        return [index, {
          x: width / 2 + Math.cos(angle) * fallbackRadius,
          y: height / 2 + Math.sin(angle) * fallbackRadius
        }];
      }));
    }

    const entries = vertices.map((index, i) => ({ index, x: xs[i], y: ys[i] }));
    return fitPositionsToCanvas(entries, width, height, padding);
  }

  function hasCoordinateSpread(values) {
    if (!values.length) return false;
    const min = Math.min(...values);
    const max = Math.max(...values);
    return Number.isFinite(min) && Number.isFinite(max) && Math.abs(max - min) > 1e-8;
  }

  function fitPositionsToCanvas(entries, width, height, padding) {
    const positions = new Map();
    if (!entries.length) return positions;
    if (entries.length === 1) {
      positions.set(entries[0].index, { x: width / 2, y: height / 2 });
      return positions;
    }

    const minX = Math.min(...entries.map((entry) => entry.x));
    const maxX = Math.max(...entries.map((entry) => entry.x));
    const minY = Math.min(...entries.map((entry) => entry.y));
    const maxY = Math.max(...entries.map((entry) => entry.y));
    const sourceWidth = Math.max(maxX - minX, 1e-6);
    const sourceHeight = Math.max(maxY - minY, 1e-6);
    const targetWidth = Math.max(width - (padding * 2), 1);
    const targetHeight = Math.max(height - (padding * 2), 1);
    const scale = Math.min(targetWidth / sourceWidth, targetHeight / sourceHeight);
    const sourceCenterX = (minX + maxX) / 2;
    const sourceCenterY = (minY + maxY) / 2;
    const targetCenterX = width / 2;
    const targetCenterY = height / 2;
    entries.forEach((entry) => {
      positions.set(entry.index, {
        x: clamp(targetCenterX + ((entry.x - sourceCenterX) * scale), padding, width - padding),
        y: clamp(targetCenterY + ((entry.y - sourceCenterY) * scale), padding, height - padding)
      });
    });
    return positions;
  }

  function compactGraphLayout(layout, scale) {
    const amount = Number.isFinite(scale) ? clamp(scale, 0.05, 4) : 1;
    if (amount === 1 || !layout || !Array.isArray(layout.nodes)) return layout;
    const centerX = layout.width / 2;
    const centerY = layout.height / 2;
    layout.nodes.forEach((node) => {
      node.x = centerX + ((node.x - centerX) * amount);
      node.y = centerY + ((node.y - centerY) * amount);
      node.vx = 0;
      node.vy = 0;
    });
    return layout;
  }

  function fitGraph(layout, width, height, margin=44) {
    margin=Math.min(margin,width*0.24,height*0.24);
    const {minX:left,minY:top,maxX,maxY}=pointBounds(layout.nodes), w=maxX-left, h=maxY-top;
    const k=Math.min(2.5/layout.scale, Math.max(1,width-2*margin)/(w||1), Math.max(1,height-2*margin)/(h||1));
    for (const n of layout.nodes) {
      n.x=width/2+(n.x-left-w/2)*k;
      n.y=height/2+(n.y-top-h/2)*k;
      n.vx=n.vy=0;
    }
    Object.assign(layout,{width,height,scale:layout.scale*k});
  }

  function settleGraph(layout, graphData, options=state.graphOptions) {
    const lengths=options?.metric ? options.lengths : null;
    layout.lengths=JSON.stringify(lengths);
    const mean=lengths?.length ? lengths.reduce((sum,x)=>sum+x,0)/lengths.length : 1;
    layout.factors=lengths?.map(x=>clamp(Math.sqrt(x/mean),.6,1.8));
    // A straight middle edge cannot bow out by stretching its two collinear springs.
    // Assign wider bends to longer parallel edges without moving either endpoint.
    if(lengths) for(const group of layout.parallel){
      const handles=group.map(i=>layout.nodeMap.get('e'+i));
      const {from,to}=handles[0], a=layout.nodeMap.get('v'+from), b=layout.nodeMap.get('v'+to);
      handles.sort((u,v)=>projectPointToSegment(u,a,b).distance-projectPointToSegment(v,a,b).distance);
      const bends=handles.map(({x,y})=>({x,y}));
      handles.sort((u,v)=>lengths[u.edgeIndex]-lengths[v.edgeIndex]).forEach((n,i)=>Object.assign(n,bends[i]));
    }
    for (let i=0;i<300;i++) {applyForces(layout,graphData,1);stepGraphLayout(layout,.85,-Infinity);}
    fitGraph(layout,layout.width,layout.height);
  }

  function animateDualGraphLayout() {
    if (!state.dualGraphAnimating || !state.dualGraphLayout || !state.dualGraphData) return;
    if (!isDualGraphVisualizationVisible()) {
      state.dualGraphAnimating = false;
      syncDualGraphLayoutControls();
      return;
    }

    const layout = state.dualGraphLayout;
    const graphData = state.dualGraphData;

    applyForces(layout,graphData,1);
    stepGraphLayout(layout,.85,20,true);
    renderVisibleDualGraphVisualizations(graphData);

    if (state.dualGraphAnimating) {
      requestAnimationFrame(animateDualGraphLayout);
    }
  }

  function applyForces(layout, graphData, alpha) {
    const nodes = layout.nodes;
    const forceAlpha = Number.isFinite(alpha) ? Math.max(0, alpha) : 1;

    // Strong repulsion between all nodes
    const repulsionStrength = 2000 * forceAlpha * layout.scale**3;
    for (let i = 0; i < nodes.length; i += 1) {
      for (let j = i + 1; j < nodes.length; j += 1) {
        const dx = nodes[j].x - nodes[i].x;
        const dy = nodes[j].y - nodes[i].y;
        const distSq = dx * dx + dy * dy + 1;
        const dist = Math.sqrt(distSq);
        const force = repulsionStrength / distSq;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;

        if (!nodes[i].fixed) {
          nodes[i].vx -= fx;
          nodes[i].vy -= fy;
        }
        if (!nodes[j].fixed) {
          nodes[j].vx += fx;
          nodes[j].vy += fy;
        }
      }
    }

    // Attraction along edges - stronger springs
    const edgeStrength = 0.1 * forceAlpha;
    graphData.edges.forEach((edge, i) => {
      const edgeLength = 80 * layout.scale * (layout.factors?.[i] ?? 1);
      const fromNode = layout.nodeMap.get(`v${edge.from}`);
      const toNode = layout.nodeMap.get(`v${edge.to}`);

      if (!fromNode || !toNode) return;

      if (edge.from === edge.to) {
        // Loop: connect vertex -> node0 -> node1 -> node2 -> vertex
        const node0 = layout.nodeMap.get(`e${i}_0`);
        const node1 = layout.nodeMap.get(`e${i}_1`);
        const node2 = layout.nodeMap.get(`e${i}_2`);

        if (node0 && node1 && node2) {
          const loopSegmentLength = edgeLength / 2;
          applySpringForce(fromNode, node0, edgeStrength, loopSegmentLength);
          applySpringForce(node0, node1, edgeStrength, loopSegmentLength);
          applySpringForce(node1, node2, edgeStrength, loopSegmentLength);
          applySpringForce(node2, fromNode, edgeStrength, loopSegmentLength);
        }
      } else {
        // Regular edge: single virtual node
        const edgeNode = layout.nodeMap.get(`e${i}`);
        if (edgeNode) {
          applySpringForce(fromNode, edgeNode, edgeStrength, edgeLength / 2);
          applySpringForce(toNode, edgeNode, edgeStrength, edgeLength / 2);
        }
      }
    });

    // Attraction for legs
    const legStrength = 0.08 * forceAlpha;
    const legLength = 60 * layout.scale;
    graphData.legs.forEach((leg, i) => {
      const legNode = layout.nodeMap.get(`l${i}`);
      const vertexNode = layout.nodeMap.get(`v${leg.vertex}`);

      if (!legNode || !vertexNode) return;
      applySpringForce(vertexNode, legNode, legStrength, legLength);
    });

    // Weak center force
    const centerStrength = 0.005 * forceAlpha;
    const centerX = layout.width / 2;
    const centerY = layout.height / 2;
    nodes.forEach((node) => {
      if (node.fixed) return;
      node.vx += (centerX - node.x) * centerStrength;
      node.vy += (centerY - node.y) * centerStrength;
    });
  }

  function applySpringForce(node1, node2, strength, targetDist) {
    const dx = node2.x - node1.x;
    const dy = node2.y - node1.y;
    const dist = Math.sqrt(dx * dx + dy * dy + 0.01);
    const force = (dist - targetDist) * strength;
    const fx = (dx / dist) * force;
    const fy = (dy / dist) * force;

    if (!node1.fixed) {
      node1.vx += fx;
      node1.vy += fy;
    }
    if (!node2.fixed) {
      node2.vx -= fx;
      node2.vy -= fy;
    }
  }

  function graphHit(event) {
    const layout=state.dualGraphLayout, r=refs.dualGraphCanvas.getBoundingClientRect();
    const x=(event.clientX-r.left)*layout.width/r.width, y=(event.clientY-r.top)*layout.height/r.height;
    const distance=p=>Math.hypot(p.x-x,p.y-y);
    if (state.pointDrag!=null) return {nearest:nearestGraphEdge(layout.paths,{x,y})};
    const point=layout.points.findIndex(p=>distance(p)<=17);
    const node=layout.nodes.find(n=>n.type!=='edge' && distance(n)<pointerHitRadius(event,15,30));
    const nearest=state.graphOptions?.metric && nearestGraphEdge(layout.paths,{x,y});
    return {x,y,node,point,nearest};
  }

  function handleDualGraphPointerDown(event) {
    if (!state.showDualGraphCanvas || !state.dualGraphLayout?.paths || state.pointDrag!=null || state.dualGraphDragging) return;
    if (event.pointerType==='mouse' && event.button!==0) return;
    const {node,point,nearest}=graphHit(event), canvas=refs.dualGraphCanvas;
    if (point>=0) state.pointDrag=point;
    else if (node) {state.dualGraphDragging=node;node.fixed=true;}
    else if (nearest?.distance<=16) {
      const points=state.graphOptions.points;
      state.pointDrag=points.length;
      state.setGraphPoints([...points,{edge:nearest.edge,at:nearest.at,coefficient:1}]);
    } else return;
    try {canvas.setPointerCapture(event.pointerId);} catch (_) {}
    canvas.style.cursor='grabbing';
    event.preventDefault();
  }

  function flushGraphPoint() {
    state.pointFrame=null;
    const i=state.pointDrag, points=state.graphOptions?.points;
    if (i!=null && points?.[i]) state.setGraphPoints(points.with(i,{...points[i],...state.pointMove}));
  }

  function handleDualGraphPointerMove(event) {
    if (!state.showDualGraphCanvas || !state.dualGraphLayout?.paths) return;
    const {node,x,y,point,nearest}=graphHit(event);
    if (state.pointDrag!=null) {
      state.pointMove={edge:nearest.edge,at:nearest.at};
      state.pointFrame??=requestAnimationFrame(flushGraphPoint);
    } else if (state.dualGraphDragging) {
      Object.assign(state.dualGraphDragging,{x,y,vx:0,vy:0});
      if (!state.dualGraphAnimating) renderVisibleDualGraphVisualizations(state.dualGraphData);
    } else {
      refs.dualGraphCanvas.style.cursor=point>=0||node?'grab':nearest?.distance<=16?'pointer':'default';
      return;
    }
    event.preventDefault();
  }

  function handleDualGraphPointerUp(event) {
    if (state.pointFrame!=null) {cancelAnimationFrame(state.pointFrame);flushGraphPoint();}
    if (state.dualGraphDragging) state.dualGraphDragging.fixed=false;
    state.pointDrag=state.dualGraphDragging=null;
    try {refs.dualGraphCanvas.releasePointerCapture(event.pointerId);} catch (_) {}
    refs.dualGraphCanvas.style.cursor='default';
  }

  function normalizeKnotCandidates(result, kind = '') {
    if (Array.isArray(result.candidates) && result.candidates.length) {
      return result.candidates
        .map((candidate) => {
          if (!candidate || typeof candidate !== 'object') return null;
          const name = String(candidate.name || '').trim();
          const label = String(candidate.label || candidate.displayName || name).trim();
          if (!name && !label) return null;
          const candidateKind = candidate.kind || kind || inferDiagramInfoKind(name);
          return {
            name,
            label: label || name,
            href: candidate.href || (name ? diagramInfoHrefFromName(name, candidateKind) : ''),
            kind: candidateKind
          };
        })
        .filter(Boolean);
    }
    if (!result.name || !result.href) return [];
    return [{
      name: result.name,
      label: result.name,
      href: result.href,
      kind: kind || inferDiagramInfoKind(result.name)
    }];
  }

  function knotCodeForDisplay(summary) {
    if (state.knotCodeKind === 'dt') return findAKnotDt(summary.dt);
    if (state.knotCodeKind === 'braid') return findAKnotBraid(summary);
    return findAKnotPd(summary.pd);
  }

  function findAKnotPd(pdText) {
    const entries = [];
    String(pdText || '').replace(/X\[([^\]]*)\]/g, (_, values) => {
      const entry = values.split(',')
        .map((value) => Number(value.trim()))
        .filter((value) => Number.isFinite(value));
      if (entry.length === 4) entries.push(entry);
      return '';
    });
    return entries.length ? JSON.stringify(entries) : '[]';
  }

  function findAKnotDt(dtText) {
    const match = /^DT\[([^\]]*)\]$/.exec(String(dtText || '').trim());
    if (!match || !match[1].trim()) return '[]';
    const values = match[1].split(',')
      .map((value) => Number(value.trim()))
      .filter((value) => Number.isFinite(value));
    return JSON.stringify(values);
  }

  function findAKnotBraid(summary) {
    return Array.isArray(summary.braid) ? JSON.stringify(summary.braid) : 'braid unavailable';
  }

  function diagramInfoHrefFromName(name, kind = '') {
    const plainName = String(name || '').replace(/^knot\s+/, '').replace(/^.*\(([^)]+)\).*$/, '$1');
    if ((kind || inferDiagramInfoKind(plainName)) === 'link') return linkInfoHrefFromName(plainName);
    return knotInfoHrefFromName(plainName);
  }

  function knotInfoHrefFromName(name) {
    const plainName = String(name || '').replace(/^knot\s+/, '').replace(/^.*\(([^)]+)\).*$/, '$1');
    return `https://knotinfo.org/diagram_display.php?${encodeURIComponent(plainName)}`;
  }

  function linkInfoHrefFromName(name) {
    const plainName = String(name || '').replace(/^link\s+/, '').replace(/^.*\(([^)]+)\).*$/, '$1');
    if (!plainName || /search/i.test(plainName)) return linkInfoSearchHref();
    return `https://knotinfo.org/linkinfo/diagram_display.php?${encodeURIComponent(plainName)}`;
  }

  function linkInfoSearchHref() {
    return 'https://knotinfo.org/linkinfo/search-general.php';
  }

  function inferDiagramInfoKind(name) {
    return /^L\d/i.test(String(name || '').trim()) ? 'link' : 'knot';
  }

  function identifyKnot(report) {
    if (!report || report.active === 0) {
      return {
        status: 'empty canvas',
        name: '',
        candidates: [],
        pd: '',
        dt: '',
        braid: null,
        href: '',
        linkText: '',
        tone: 'bad'
      };
    }
    if (report.openEnds > 0) {
      return {
        status: 'not a knot/link',
        name: `${report.components} components, ${report.openEnds} open ends`,
        candidates: [],
        pd: '',
        dt: '',
        braid: null,
        href: '',
        linkText: '',
        tone: 'bad',
        kind: report.components > 1 ? 'link' : 'knot'
      };
    }
    if (state.wrapped || hasGluedBoundaryPairs()) {
      return {
        status: `${state.wrapped ? 'wrapped' : 'glued-boundary'} ${report.components > 1 ? 'link' : 'knot'} candidate`,
        name: 'further exploration remains experimental',
        candidates: [],
        pd: '',
        dt: '',
        braid: null,
        href: '',
        linkText: '',
        tone: 'bad',
        kind: report.components > 1 ? 'link' : 'knot'
      };
    }

    const engine = window.MosaicKnotEngine;
    if (!engine || typeof engine.identify !== 'function') {
      return {
        status: 'engine unavailable',
        name: 'mosaic_knot_engine.js did not load',
        candidates: [],
        pd: '',
        dt: '',
        braid: null,
        href: '',
        linkText: '',
        tone: 'bad',
        kind: report.components > 1 ? 'link' : 'knot',
        showDetails: true
      };
    }

    const isLink = report.components > 1;
    const result = engine.identify({
      rows: state.rows,
      cols: state.cols,
      lattice: state.lattice,
      wrapped: state.wrapped,
      method: 'invariants',
      tiles: state.tiles.map((tile) => normalizeTile(tile).map((pair) => pair.slice(0, 2)))
    });
    const kind = result.kind || (isLink ? 'link' : 'knot');
    const linkFallback = isLink && result.ok && !result.name;

    return {
      status: result.status || (isLink ? 'link code generated' : 'code generated'),
      name: result.name || (linkFallback ? `${report.components} component link` : ''),
      candidates: normalizeKnotCandidates(result, kind),
      pd: result.pd || '',
      dt: result.dt || '',
      braid: Array.isArray(result.braid) ? result.braid.slice() : null,
      href: result.href || (isLink ? linkInfoSearchHref() : ''),
      linkText: result.linkText || (isLink ? 'LinkInfo search' : 'more data'),
      tone: result.tone || (result.name ? 'good' : 'bad'),
      kind,
      showDetails: true
    };
  }

  function countMosaicCrossings() {
    return state.tiles.reduce((total, tile) => total + countTileCrossings(tile), 0);
  }

  function countTileCrossings(tile) {
    const arcs = normalizeTile(tile);
    const sides = getLattice().sides;
    let count = 0;
    for (let left = 0; left < arcs.length; left += 1) {
      for (let right = left + 1; right < arcs.length; right += 1) {
        if (pairsCrossInTile(arcs[left], arcs[right], sides)) count += 1;
      }
    }
    return count;
  }

  function pairsCrossInTile(left, right, sides) {
    if (left[0] === right[0] || left[0] === right[1] || left[1] === right[0] || left[1] === right[1]) {
      return false;
    }
    const rightStartInside = dirBetweenCyclic(right[0], left[0], left[1], sides);
    const rightEndInside = dirBetweenCyclic(right[1], left[0], left[1], sides);
    return rightStartInside !== rightEndInside;
  }

  function dirBetweenCyclic(dir, start, end, sides) {
    const span = modulo(end - start, sides);
    const offset = modulo(dir - start, sides);
    return offset > 0 && offset < span;
  }

  function resizeCanvas() {
    const widthAvailable = Math.max(280, refs.canvasWrap.clientWidth || 720);
    const margin = widthAvailable < 430 ? 18 : 28;
    const dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    const lattice = getLattice();
    let logicalWidth;
    let logicalHeight;
    let radius;
    let periodA;
    let periodB;
    const cells = [];

    if (lattice.shape === 'square') {
      const size = clamp((widthAvailable - margin * 2) / state.cols, 24, 58);
      radius = size / 2;
      logicalWidth = Math.ceil((state.cols * size) + margin * 2);
      logicalHeight = Math.ceil((state.rows * size) + margin * 2);
      periodA = { x: state.cols * size, y: 0 };
      periodB = { x: 0, y: state.rows * size };
      for (let row = 0; row < state.rows; row += 1) {
        for (let col = 0; col < state.cols; col += 1) {
          cells[indexOf(row, col, state.cols)] = {
            row,
            col,
            x: margin + radius + (col * size),
            y: margin + radius + (row * size)
          };
        }
      }
    } else {
      const hexWidthFactor = Math.sqrt(3) * (state.cols + 0.5);
      radius = clamp((widthAvailable - margin * 2) / hexWidthFactor, 16, 48);
      const hexWidth = Math.sqrt(3) * radius;
      logicalWidth = Math.ceil(hexWidth * (state.cols + 0.5) + margin * 2);
      logicalHeight = Math.ceil((2 * radius) + ((state.rows - 1) * 1.5 * radius) + margin * 2);
      periodA = { x: state.cols * hexWidth, y: 0 };
      periodB = { x: state.rows * hexWidth / 2, y: state.rows * 1.5 * radius };
      for (let row = 0; row < state.rows; row += 1) {
        for (let col = 0; col < state.cols; col += 1) {
          const axial = offsetToAxial(row, col);
          cells[indexOf(row, col, state.cols)] = {
            row,
            col,
            q: axial.q,
            r: axial.r,
            x: margin + (hexWidth / 2) + (hexWidth * (axial.q + (axial.r / 2))),
            y: margin + radius + (row * 1.5 * radius)
          };
        }
      }
    }

    refs.canvas.style.aspectRatio = `${logicalWidth} / ${logicalHeight}`;
    const displayedWidth = Number(refs.canvas.clientWidth) || widthAvailable;
    const renderMetrics = mainCanvasRenderMetrics(logicalWidth, logicalHeight, displayedWidth, dpr);
    refs.canvas.width = renderMetrics.backingWidth;
    refs.canvas.height = renderMetrics.backingHeight;

    geometry = {
      width: logicalWidth,
      height: logicalHeight,
      radius,
      dpr: renderMetrics.backingScale,
      devicePixelRatio: dpr,
      cssScale: renderMetrics.cssScale,
      displayedWidth: renderMetrics.displayedWidth,
      shape: lattice.shape,
      periodA,
      periodB,
      cells
    };
    if (spaceView.session && spaceView.role === 'mosaic-view') {
      spaceView.session.boardRadius=radius*geometry.cssScale;
      if (spaceView.session.ball) projectBall(spaceView.session.ball);
    }
  }

  function draw(report) {
    boardReport = report;
    if (!geometry) resizeCanvas();
    if (spaceView.role === 'mosaic-homology') return drawLoopInfo();
    if (spaceView.role === 'mosaic-billiards' || spaceView.role === 'mosaic-poincare') return;
    const canvas = refs.canvas;
    const ctx = canvas.getContext('2d');
    const palette = getPalette();
    const graphData = isDualGraph() ? collectDualGraphData(report, { requireSingleComponent: false }) : null;

    ctx.setTransform(geometry.dpr, 0, 0, geometry.dpr, 0, 0);
    ctx.clearRect(0, 0, geometry.width, geometry.height);
    ctx.fillStyle = '#fffdf8';
    ctx.fillRect(0, 0, geometry.width, geometry.height);

    if (state.wrapped) {
      const offsets = getBoardCopyOffsets();
      const pickedLift = buildPickedLiftContext(report, offsets);
      ctx.save();
      applyViewTransform(ctx);
      offsets.forEach((offset) => {
        drawBoardCopy(ctx, report, palette, offset, pickedLift);
      });
      if (shouldDrawSeifertBackground() && graphData && graphData.isValid) drawHalfEdgeDecorationLabels(ctx, graphData, palette);
      drawPreviewOverlay(ctx, palette, report);
      drawBackgroundBilliardOverlay(ctx, palette);
      drawBackgroundHomologyOverlay(ctx);
      drawPickHoverOverlay(ctx, palette, report);
      ctx.restore();
      drawDragGhost(ctx, palette);
      return;
    }

    drawBoardCopy(ctx, report, palette, { x: 0, y: 0, copyCol: 0, copyRow: 0 }, null);
    drawHyperbolicMetricHeatmap(ctx);
    if (shouldDrawSeifertBackground() && graphData && graphData.isValid) drawHalfEdgeDecorationLabels(ctx, graphData, palette);
    drawPreviewOverlay(ctx, palette, report);
    drawBackgroundHoverOverlay(ctx, palette);
    drawBackgroundCuspOverlay(ctx, palette, report);
    drawBackgroundBilliardOverlay(ctx, palette);
    drawBackgroundHomologyOverlay(ctx);
    drawPickHoverOverlay(ctx, palette, report);
    drawDragGhost(ctx, palette);
  }

  function drawHyperbolicMetricHeatmap(ctx) {
    const result = state.hyperbolicMetricResult;
    const mode = state.hyperbolicMetricHeatmap;
    if (state.backgroundMetric !== 'hyperbolic' || !result || !['scale', 'residual'].includes(mode) || !geometry) return;
    const values = mode === 'scale'
      ? result.u.map((value) => Math.exp(clamp(value, -12, 12)))
      : result.residuals.map((value) => Math.abs(value));
    const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
    if (!sorted.length) return;
    ctx.save();
    const low = sorted[Math.floor((sorted.length - 1) * 0.05)];
    const high = sorted[Math.floor((sorted.length - 1) * 0.95)];
    const color = (value) => {
      const t = high > low ? clamp((value - low) / (high - low), 0, 1) : 0.5;
      if (t < 0.5) {
        const q = t * 2;
        return `rgba(${Math.round(36 + 209 * q)},${Math.round(104 + 136 * q)},${Math.round(180 + 43 * q)},0.34)`;
      }
      const q = (t - 0.5) * 2;
      return `rgba(${Math.round(245 - 48 * q)},${Math.round(240 - 179 * q)},${Math.round(223 - 172 * q)},0.34)`;
    };
    ctx.save();
    result.mesh.triangles.forEach((triangle) => {
      const cell = geometry.cells[triangle.tileIndex];
      if (!cell) return;
      const value = triangle.ids.reduce((sum, id) => sum + values[id], 0) / 3;
      ctx.beginPath();
      triangle.local.forEach((point, index) => {
        const x = cell.x + point.x * geometry.radius;
        const y = cell.y + point.y * geometry.radius;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fillStyle = color(value);
      ctx.fill();
    });
    ctx.restore();
  }

  function drawBoardCopy(ctx, report, palette, offset, pickedLift) {
    ctx.save();
    ctx.translate(offset.x, offset.y);
    for (let index = 0; index < state.tiles.length; index += 1) {
      drawTile(ctx, index, report, palette, offset, pickedLift);
    }
    drawSeifertBoundaryComponents(ctx);
    drawBackgroundBoundaries(ctx);
    drawInputHoleMarkers(ctx, palette);
    ctx.restore();
  }

  function drawBackgroundHoverOverlay(ctx, palette) {
    if (!isGluedBoundaryMode() || state.inputMode !== 'background') return;
    drawPendingGlueChains(ctx);
    if (state.pendingGlueEdge) {
      const pendingSegment = boundaryEdgeSegment(state.pendingGlueEdge);
      if (pendingSegment) {
        ctx.save();
        ctx.lineCap = 'round';
        drawHoverEdgeSegment(ctx, pendingSegment, palette.accent2, hoverEdgeLineWidth(geometry.radius) * 1.25);
        ctx.restore();
      }
    }
    if (!state.backgroundHoverEdge) return;
    const hit = state.backgroundHoverEdge;
    const radius = geometry.radius;
    const lineWidth = hoverEdgeLineWidth(radius);
    ctx.save();
    ctx.lineCap = 'round';
    if (hit.nextIndex == null) {
      const segment = boundaryEdgeSegment(hit);
      if (segment) drawHoverEdgeSegment(ctx, segment, palette.accent, lineWidth);
    } else {
      const cell = geometry.cells[hit.index];
      const nextCell = geometry.cells[hit.nextIndex];
      if (cell && nextCell) {
        pairedTileEdgeSegmentsBetweenCells(cell, nextCell, hit.dir, radius).forEach((edgeSegment) => {
          drawHoverEdgeSegment(ctx, edgeSegment, palette.accent, lineWidth);
        });
      }
    }
    ctx.restore();
  }

  function drawBackgroundCuspOverlay(ctx, palette, report) {
    if (!shouldShowBackgroundCusps(report)) return;
    const vertices = computeDisplayedBackgroundCuspVertices();
    if (!vertices.length) return;
    const displayLayout = backgroundCuspDisplayLayout(vertices);
    const selectedKey = state.selectedBackgroundCusp;
    const hoverKey = state.backgroundHoverCusp && state.backgroundHoverCusp.id;
    ctx.save();
    vertices.forEach((vertex) => {
      const active = vertex.id === selectedKey;
      const hover = vertex.id === hoverKey;
      drawBackgroundCuspMarker(ctx, vertex, palette, active, hover, displayLayout.get(vertex.id));
      if (active) drawBackgroundCuspCornerHighlights(ctx, vertex, palette);
    });
    ctx.restore();
  }

  function drawBackgroundBilliardOverlay(ctx, palette) {
    if (state.inputMode !== 'background' || (!spaceView.session && !isBackgroundBilliardAction())) return;
    const billiard = backgroundBilliardState();
    const radius = geometry.radius;
    ctx.save();
    drawBackgroundBilliardTrail(ctx, billiard, radius);
    const visibleHits = visibleBackgroundBilliardHits(billiard);
    if (visibleHits.length) {
      ctx.fillStyle = '#d11f1f';
      visibleHits.forEach((point) => {
        circle(ctx, point.x, point.y, Math.max(2.2, radius * 0.055));
      });
    }
    if (billiard.position) {
      if (billiard.direction) {
        drawBackgroundBilliardDirectionArrow(ctx, billiard, radius, geometry.cssScale);
      } else if (billiard.aimPoint) {
        ctx.strokeStyle = BALL_COLOR;
        ctx.lineWidth = Math.max(1.1, radius * 0.032);
        ctx.setLineDash([Math.max(3, radius * 0.09), Math.max(3, radius * 0.09)]);
        ctx.beginPath();
        ctx.moveTo(billiard.position.x, billiard.position.y);
        ctx.lineTo(billiard.aimPoint.x, billiard.aimPoint.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = BALL_COLOR;
      circle(ctx, billiard.position.x, billiard.position.y, Math.max(2.6, radius * 0.07));
      ctx.strokeStyle = '#fffdf8';
      ctx.lineWidth = Math.max(1, radius * 0.028);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBackgroundHomologyOverlay(ctx) {
    if (!loopState().surface || !geometry) return;
    ctx.save();
    drawBackgroundHomologyCords(ctx);
    ctx.restore();
  }

  function mainCanvasRenderMetrics(logicalWidth, logicalHeight, displayedWidth, devicePixelRatio) {
    const width = Math.max(1, Number(logicalWidth) || 1);
    const height = Math.max(1, Number(logicalHeight) || 1);
    const cssWidth = Math.max(1, Number(displayedWidth) || width);
    const pixelRatio = clamp(Number(devicePixelRatio) || 1, 1, 2.5);
    const cssScale = cssWidth / width;
    const backingScale = cssScale * pixelRatio;
    return {
      displayedWidth: cssWidth,
      cssScale,
      backingScale,
      backingWidth: Math.max(1, Math.ceil(width * backingScale)),
      backingHeight: Math.max(1, Math.ceil(height * backingScale))
    };
  }

  // A native editor is a projection. The session, including its animation
  // clock, belongs to the space. Snapshots contain just the curve data.
  const spaceView = { session: null, cover: null, role: '', showBoard: null };
  const localLoops = { surface: null, basis: [], drawn: null, cusp: null, drawing: false,
    drag: null, hover: null, animation: null };
  function loopState() { return spaceView.session?.loops || localLoops; }

  function redrawLoops() {
    spaceView.session?.emit('loops', syncSpaceView);
    draw(boardReport);
  }

  // Flat collision detection and drawing use the editor's logical geometry.
  // Exchange only tile-local samples, including both ends of a seam crossing.
  function localBall() {
    const ball = backgroundBilliardState();
    const sample = ({ tileIndex = ball.tileIndex, x, y, ...rest }) =>
      ({ ...rest, tileIndex, local: tileLocalPoint(tileIndex, { x, y }) });
    return { tileIndex: ball.tileIndex, local: tileLocalPoint(ball.tileIndex, ball.position),
      direction: ball.direction, launch: ball.launch, playing: ball.playing, hitCusp: ball.hitCusp,
      lastReversedGroup: ball.lastReversedGroup, trailColorMode: ball.trailColorMode,
      speed: state.backgroundBilliardSpeed, trailLength: state.backgroundBilliardTrailLength,
      trail: ball.trailPoints.map(sample), hits: ball.hitPoints.map(sample) };
  }

  function projectBall(ball) {
    const point = ({ tileIndex, local, ...rest }) => {
      const cell = geometry.cells[tileIndex];
      return { ...rest, tileIndex, x: cell.x + local.x * geometry.radius, y: cell.y + local.y * geometry.radius };
    };
    const view = backgroundBilliardState();
    if (!ball) {
      Object.assign(view, resetBackgroundBilliardState());
      return;
    }
    const { local, trail, hits, speed, trailLength, ...fields } = ball;
    state.backgroundBilliardSpeed = speed;
    state.backgroundBilliardTrailLength = trailLength;
    Object.assign(view, fields, { aimPoint: null, position: local && point({ tileIndex: ball.tileIndex, local }),
      trailPoints: trail.map(point), hitPoints: hits.map(point) });
  }

  // The native snapshot enumerates state. Save a moving ball only with
  // its driver, never with the canvas that merely draws its trail.
  function syncBallSnapshot() {
    const { session, role } = spaceView;
    const enumerable = role !== 'mosaic-view' && (!session.driver || session.driver === stepBackgroundBilliardAnimation);
    if (state.propertyIsEnumerable('backgroundBilliard') !== enumerable) {
      Object.defineProperty(state, 'backgroundBilliard', { enumerable });
    }
  }

  function publishBall(reset=false) {
    const { session } = spaceView;
    if (!session) return;
    session.ball = localBall();
    if (reset || !session.ball.local) {
      const {cover,ball}=session;
      cover.ball=null;
      cover.pending.length=0;
      if (cover.model && ball.local) {
        const view=cover.picture==='conformal' ? cover.model.disc : cover.model;
        cover.cam=C.camera(view,cover.model.sigma?.length ? 2*ball.tileIndex : ball.tileIndex);
        cover.pan={x:0,y:0};
      }
    }
    syncLift(session);
    spaceView.cover?.sync();
    if (!session.ball.playing) session.driver = null;
    syncBallSnapshot();
    session.emit('ball', syncSpaceView);
  }

  function syncSpaceView(change) {
    const { session, role } = spaceView;
    if (!session || !geometry) return;
    const board = role === 'mosaic-view', homology = role === 'mosaic-homology';
    if (board && change!=='ball') session.boardRadius=geometry.radius*geometry.cssScale;
    if (homology && change === 'ball' || !homology && !board && change === 'loops') return;
    if (!homology && change !== 'loops' && change !== 'action') {
      syncBallSnapshot();
      projectBall(session.ball);
      if (!board) syncBackgroundBilliardControls();
    }
    if ((homology || board) && change !== 'ball') {
      const loops = session.loops;
      if (loops.relaxed) animateLoops();
      if (board && change !== 'loops') {
        for (const [value, label] of [['loops', 'Draw or drag loops'], ['billiard', 'Place the ball']]) {
          const option = refs.backgroundAction.querySelector('option[value="' + value + '"]');
          if (session.has(value) && !option) refs.backgroundAction.add(new Option(label, value));
          if (!session.has(value)) option?.remove();
        }
        state.backgroundAction = session.action;
        if (state.backgroundAction !== 'loops') loops.hover = null;
        if (!isBackgroundBilliardAction()) backgroundBilliardState().aimPoint = null;
        state.hoverIndex = -1;
        state.backgroundHoverEdge = state.backgroundHoverCusp = null;
        clearGluedBoundaryHover();
        if (!isBackgroundGlueAction()) clearPendingGlueEdge();
        syncBackgroundModeControls();
      }
    }
    spaceView.cover?.sync();
    if (!board && !homology && change === 'action') syncBackgroundBilliardControls();
    syncMainCanvasCursor();
    draw(boardReport);
  }
  const LOOP_INK = '#22302e';

  function homologyLabel(index) {
    return 'a' + String(index + 1).replace(/\d/g, d => '₀₁₂₃₄₅₆₇₈₉'[d]);
  }

  function homologyGroupText({ freeRank, torsion }) {
    const terms = torsion.map(order => 'ℤ/' + order);
    if (freeRank) terms.unshift('ℤ' + (freeRank === 1 ? '' : String(freeRank).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d])));
    return 'H₁ = ' + (terms.join(' ⊕ ') || '0');
  }

  function loopClass(surface, analysis, sides) {
    if (!sides.length) return '0';
    const arcs = sides.map((id, i) => {
      const { t, s } = surface.glue.get(id);
      const toDir = Number(sides[(i + 1) % sides.length].split(':')[1]);
      return { index: t, fromDir: s, toDir };
    });
    const result = backgroundHomologyApi().classifyArcLoop(analysis, arcs);
    if (!result.valid) throw new Error(result.reason);
    let text = '';
    result.coordinates.forEach(({ coefficient: n }, i) => {
      if (!n) return;
      const magnitude = n < 0n ? -n : n;
      text += (n < 0n ? (text ? ' − ' : '−') : (text ? ' + ' : ''))
        + (magnitude === 1n ? '' : magnitude.toString()) + homologyLabel(i);
    });
    return text || '0';
  }

  function basisCurves(surface, analysis) {
    return surface.strands(analysis.generators).map((p,i) => ({
      p, original:p.slice(), held:-1, still:0, label:homologyLabel(i), color:HOMOLOGY_COLORS[i % HOMOLOGY_COLORS.length]
    }));
  }

  function loopSurface(loops = loopState(), complex) {
    if (!loops.surface) {
      loops.surface = SurfaceLoops.make(SurfaceLoops.fromComplex(complex || currentBackgroundCellComplex()));
      loops.cusp = loops.surface.cusps[0];
    }
    return loops.surface;
  }

  function loopSnapshot() {
    const {surface,analysis,show,relaxed,basis,drawn,cusp,drawing} = loopState();
    if (!surface) return null;
    const {p,hand} = surface.pen;
    const input = analysis ? null : {lattice:surface.lattice,rows:surface.rows,cols:surface.cols,tiles:surface.tiles,glue:surface.glue};
    return structuredClone({input,analysis,show,relaxed,basis,drawn,cusp:cusp?.v,drawing,pen:drawing && {p,hand}});
  }

  function restoreLoops(saved) {
    const session = spaceView.session;
    session.resetLoops();
    if (saved) {
      const {input,analysis,show,relaxed,basis,drawn,cusp,drawing,pen} = structuredClone(saved);
      const surface = SurfaceLoops.make(input || SurfaceLoops.fromComplex(analysis.complex));
      if (pen) Object.assign(surface.pen,pen);
      for (const curve of [...basis,drawn]) if (curve) curve.held = -1;
      Object.assign(session.loops,{surface,analysis,show,relaxed,basis,drawn,drawing,
        cusp:surface.cusps.find(c=>c.v===cusp)});
    }
    session.emit('loops');
  }

  function toggleRelax() {
    const loops = loopState();
    loops.relaxed = !loops.relaxed;
    if (loops.relaxed) return;
    spaceView.session?.jobs.delete(loops.animation);
    loops.animation = null;
    if (loops.drag?.curve) loops.drag = null;
    for (const curve of [...loops.basis,loops.drawn]) if (curve) {
      Object.assign(curve,{p:curve.original.slice(),held:-1,still:0,vanished:false});
      delete curve.mark;
    }
  }

  function startLoopDrawing(drawing = true) {
    loopSurface().pen.p = [];
    if (loopState().drag?.curve) loopState().drag.curve.held = -1;
    Object.assign(loopState(), { drawing, drag: null, hover: null });
    syncMainCanvasCursor();
    redrawLoops();
  }

  function visibleLoops() {
    const {basis,show,drawn} = loopState();
    const curves = show ? basis : [];
    return drawn && !drawn.vanished ? [...curves,drawn] : curves;
  }

  function loopLength(curve) {
    const {surface} = loopState();
    return curve.p.reduce((sum,p,i) => sum + surface.dist(p,curve.p[(i+1)%curve.p.length]),0);
  }

  function animateLoops() {
    if (!loopState().relaxed || loopState().animation != null || typeof requestAnimationFrame !== 'function') return;
    if (!visibleLoops().some(curve => curve.still < 30)) return;
    const session = spaceView.session;
    const step = () => {
      if (session !== spaceView.session) return;
      loopState().animation = null;
      const { surface, drag } = loopState();
      for (const curve of visibleLoops()) {
        if (curve.still >= 30) continue;
        const motion = surface.frame(curve, drag?.hold);
        curve.still = curve.held < 0 && motion < 1e-5 ? curve.still + 1 : 0;
        if (curve === loopState().drawn && curve.held < 0 && loopLength(curve) < .2) {
          curve.vanished = true;
          if (loopState().hover === curve) loopState().hover = null;
          syncMainCanvasCursor();
        }
      }
      redrawLoops();
      animateLoops();
    };
    if (session) {
      loopState().animation = step;
      session.schedule(step);
    } else loopState().animation = requestAnimationFrame(step);
  }

  // The engine measures lengths in tile sides. Square origins are upper
  // left corners, hexagon origins are centres. Both views use the same
  // projections for rendering and hit testing.
  function loopProjection(inset) {
    const { surface, cusp } = loopState();
    if (inset) {
      const center = refs.homologyDisc.clientWidth / 2, radius = center - 6;
      const scale = radius / (0.6 ** (1 / surface.caps[cusp.v].b));
      return { center, radius, scale, unit: 1, project: ([x, y]) => ({ x: center + x * scale, y: center + y * scale }) };
    }
    const half = surface.m === 4 ? geometry.radius : 0, scale = geometry.radius + half;
    const project = p => ({ x: geometry.cells[p.t].x - half + p.x * scale, y: geometry.cells[p.t].y - half + p.y * scale });
    return { scale, project, unit: 1 / geometry.cssScale };
  }

  function eachCuspDot(view, visit) {
    const { surface } = loopState();
    for (const cusp of surface.cusps) for (const { t, c } of surface.list[cusp.v]) {
      const [x, y] = surface.C[c];
      visit(cusp, view.project({ t, x, y }));
    }
  }

  function eachLoopSegment(curve, view, visit) {
    const { surface: s, cusp } = loopState();
    curve.p.forEach((q, i, points) => {
      const next = points[(i + 1) % points.length];
      if (view.radius) {
        for (let c = 0; c < s.m; c++) {
          if (s.at.get(s.key(q.t, c)).v !== cusp.v) continue;
          const w = s.toW(q, c);
          if (Math.hypot(...w) ** s.caps[cusp.v].b > 0.8) continue;
          if (!s.list[cusp.v].some(wedge => wedge.t === next.t)) continue;
          visit(view.project(w), view.project(s.lift(cusp.v, w, next)), i, 0, 1);
        }
      } else {
        let last;
        s.sub(q, next, 6).forEach(({ v, w }, j) => {
          const point = view.project(s.fromW(v, w));
          if (last && Math.hypot(last.x - point.x, last.y - point.y) < view.scale * 0.3)
            visit(last, point, i, (j - 1) / 6, 1 / 6);
          last = point;
        });
      }
    });
  }

  function drawLoopLabel(ctx, label, color, x, y) {
    ctx.save();
    ctx.font = '600 ' + 15 / geometry.cssScale + 'px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = 4 / geometry.cssScale;
    ctx.strokeText(label, x, y);
    ctx.fillStyle = color;
    ctx.fillText(label, x, y);
    ctx.restore();
  }

  // Score once, then carry the chosen sample through resampling. Re-ranking
  // on every frame would flip the label between nearly equal clearances.
  function placeLoopMarks(curves,view) {
    if (curves.every(c=>!c.label || c.mark!=null)) return;
    const obstacles = [];
    eachCuspDot(view,(_,p)=>obstacles.push(p));
    for (const {first,second} of state.gluedEdges) for (const side of [first,second]) {
      const segment = boundaryEdgeSegment(side);
      if (!segment) continue;
      const {start,end} = segment;
      obstacles.push({x:.4*start.x+.6*end.x,y:.4*start.y+.6*end.y});
    }
    const samples = curves.map(c=>c.p.map(view.project));
    curves.forEach((curve,k)=>{
      if (!curve.label) return;
      const points=samples[k];
      let best=-1;
      if (curve.mark==null) points.forEach((p,i)=>{
        const q=points[(i+1)%points.length];
        if (Math.hypot(p.x-q.x,p.y-q.y)>view.scale*.3) return;
        const angle=Math.atan2(q.y-p.y,q.x-p.x);
        const x=p.x+15*view.unit*Math.sin(angle), y=p.y-15*view.unit*Math.cos(angle);
        let gap=Infinity;
        const avoid=r=>{
          gap=Math.min(gap,(r.x-p.x)**2+(r.y-p.y)**2,(r.x-x)**2+(r.y-y)**2);
        };
        obstacles.forEach(avoid);
        samples.forEach((line,j)=>{if(j!==k)line.forEach(avoid);});
        if (gap>best) { best=gap; curve.mark=i; }
      });
      const i=curve.mark??0,p=points[i],q=points[(i+1)%points.length];
      const angle=Math.atan2(q.y-p.y,q.x-p.x);
      obstacles.push(p,{x:p.x+15*view.unit*Math.sin(angle),y:p.y-15*view.unit*Math.cos(angle)});
    });
  }

  function drawLoop(ctx, curve, view) {
    const { unit } = view;
    ctx.lineWidth = unit * (loopState().drag?.curve === curve || loopState().hover === curve ? 4.5 : 2.8);
    ctx.strokeStyle = curve.color;
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    const at = curve.mark ?? Math.floor(curve.p.length / 2);
    let mark, best = Infinity;
    eachLoopSegment(curve, view, (a, b, i) => {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      const distance = (i - at + curve.p.length) % curve.p.length;
      if (distance < best && Math.hypot(a.x - b.x, a.y - b.y) > 1e-6) {
        mark = { a, b };
        best = distance;
      }
    });
    ctx.stroke();
    if (!mark || view.radius) return;
    const { a, b } = mark, angle = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(angle);
    ctx.scale(unit, unit);
    ctx.fillStyle = curve.color;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-6, -6);
    ctx.fill();
    ctx.restore();
    if (curve.label) drawLoopLabel(ctx, curve.label, curve.color, a.x + 15 * unit * Math.sin(angle), a.y - 15 * unit * Math.cos(angle));
  }

  function drawCuspInset() {
    if (!loopState().cusp || refs.homologyInset.hidden) return;
    const { surface, cusp } = loopState(), canvas = refs.homologyDisc;
    const view = loopProjection(true), { center, radius, scale } = view;
    if (radius <= 0) return;
    const size = Math.round(2 * center * geometry.devicePixelRatio);
    if (canvas.width !== size || canvas.height !== size) canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d'), ratio = size / (2 * center);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, 2 * center, 2 * center);
    ctx.save();
    ctx.fillStyle = '#f8f5ee';
    circle(ctx, center, center, radius);
    ctx.clip();
    ctx.fillStyle = '#e3ebe7';
    circle(ctx, center, center, surface.caps[cusp.v].s * scale);
    ctx.strokeStyle = '#c3cdc6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const count = surface.list[cusp.v].length;
    for (let i = 0; i < count; i++) {
      const theta = i * surface.TAU / count;
      ctx.moveTo(center, center);
      ctx.lineTo(center + radius * Math.cos(theta), center + radius * Math.sin(theta));
    }
    ctx.stroke();
    for (const curve of visibleLoops()) drawLoop(ctx, curve, view);
    ctx.restore();
  }

  function drawLoopInfo() {
    syncBackgroundHomologyCard(boardReport);
    const { surface, cusp, drawn, analysis } = loopState(), curves = visibleLoops();
    const output = refs.homologyLengths;
    const rows = drawn?.vanished ? [...curves,drawn] : curves;
    while (output.childElementCount > rows.length) output.lastElementChild.remove();
    rows.forEach((curve,i) => {
      let row = output.children[i];
      if (!row) {
        row = document.createElement('div');
        row.className = 'stat-row';
        for (const name of ['stat-label','stat-value']) {
          const item = document.createElement('span');
          item.className = name;
          row.append(item);
        }
        output.append(row);
      }
      const [name,value] = row.children;
      const label = curve.label || (curve.vanished ? tk(analysis ? 'zero' : 'vanished')
        : analysis ? tk('classified',{value:curve.classText}) : tk('loop'));
      const length = curve.vanished ? '' : loopLength(curve).toFixed(3);
      if (name.textContent !== label) name.textContent = label;
      if (value.textContent !== length) value.textContent = length;
      name.style.color = curve.color;
    });
    refs.homologyInset.hidden = !cusp || !curves.length;
    if (refs.homologyInset.hidden) return;
    const caption = tk('cusp',{angle:formatPiMultiple(surface.V[cusp.v]).replace('pi','π')});
    if (refs.homologyCaption.textContent !== caption) refs.homologyCaption.textContent = caption;
    drawCuspInset();
  }

  function drawBackgroundHomologyCords(ctx) {
    const { surface, cusp, drawing, drag } = loopState();
    const curves = visibleLoops();
    const hidden = !cusp || !curves.length;
    if (refs.homologyInset.hidden !== hidden) refs.homologyInset.hidden = hidden;
    if (!curves.length && !drawing) return;
    const view = loopProjection(false), { project, unit } = view;
    const dot = (p, color, radius, stroke) => {
      ctx.fillStyle = color;
      circle(ctx, p.x, p.y, radius * unit);
      ctx.lineWidth = (stroke === LOOP_INK ? 2.5 : 1) * unit;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    };
    placeLoopMarks(curves,view);
    for (const curve of curves) drawLoop(ctx, curve, view);
    if (!refs.homologyInset.hidden) {
      eachCuspDot(view, (q, p) => dot(p, q === cusp ? '#55605a' : '#fff', q === cusp ? 5 : 4, '#55605a'));
    }
    if (drag?.curve && !drag.hold.w) dot(project(drag.curve.p[drag.curve.held]), '#fff', 6, drag.curve.color);
    const { pen } = surface;
    if (!drawing || !pen.p.length) return;
    ctx.strokeStyle = LOOP_INK;
    ctx.lineWidth = 3.4 * unit;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    let last;
    for (const point of pen.p) {
      const p = project(point);
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < view.scale * 0.3) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      last = p;
    }
    ctx.stroke();
    dot(project(pen.p[0]), LOOP_INK, pen.p.length >= 12 && pen.closing() ? 9 : 5, LOOP_INK);
    dot(last, '#fff', 6, LOOP_INK);
  }

  function loopPointer(event) {
    const inset = event.currentTarget === refs.homologyDisc;
    const view = loopProjection(inset);
    if (!inset) {
      const point = clientPointToBoardPoint(event.clientX, event.clientY);
      const origin = view.project({ t: 0, x: 0, y: 0 });
      return { view, point, pointer: [(point.x - origin.x) / view.scale, (point.y - origin.y) / view.scale] };
    }
    const rect = refs.homologyDisc.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const x = point.x - view.center, y = point.y - view.center;
    const factor = Math.min(1, view.radius * 0.98 / Math.hypot(x, y)) / view.scale;
    return { view, point, w: [x * factor, y * factor] };
  }

  function pickLoop({ point, view }, touch) {
    if (view.radius && Math.hypot(point.x - view.center, point.y - view.center) > view.radius) return;
    let best, limit = (touch ? 26 : 14) * view.unit;
    for (const curve of visibleLoops()) eachLoopSegment(curve, view, (a, b, i, start, step) => {
      const { distance, t } = projectPointToSegment(point, a, b);
      if (distance >= limit) return;
      best = { curve, index: start + step * t < 0.5 ? i : (i + 1) % curve.p.length };
      limit = distance;
    });
    return best;
  }

  function beginBackgroundHomologyCordDrag(event) {
    const { surface, drawing, cusp } = loopState();
    if (event.currentTarget === refs.canvas && state.backgroundAction !== 'loops') return false;
    if (!surface || event.button) return false;
    if (loopState().drag) return true;
    const hit = loopPointer(event), { point, view, pointer, w } = hit;
    const touch = event.pointerType === 'touch';
    let drag;
    if (drawing) {
      if (w) return true;
      const tip = surface.pen.p.at(-1);
      if (!tip) {
        const t = hitTest(event.clientX, event.clientY, { radiusScale: 1 });
        if (t < 0) return true;
        const [x, y] = surface.origin(t);
        surface.pen.start({ t, x: pointer[0] - x, y: pointer[1] - y });
      } else {
        const end = view.project(tip);
        if (Math.hypot(end.x - point.x, end.y - point.y) > 28 * view.unit) return true;
      }
      drag = {};
    } else {
      let selected;
      if (!w && !refs.homologyInset.hidden) eachCuspDot(view, (q, p) => {
        if (Math.hypot(p.x - point.x, p.y - point.y) < (touch ? 18 : 9) * view.unit) selected = q;
      });
      if (selected) {
        loopState().cusp = selected;
        redrawLoops();
        return true;
      }
      const picked = pickLoop(hit, touch);
      if (!picked) return true;
      const { curve, index } = picked;
      loopState().relaxed = true;
      curve.held = index;
      curve.still = 0;
      drag = { curve, hold: w ? { v: cusp.v, w } : { F: [1, 0, 0, 1, 0, 0], pointer } };
    }
    loopState().hover = null;
    loopState().drag = { ...drag, pointerId: event.pointerId };
    event.currentTarget.setPointerCapture(event.pointerId);
    syncMainCanvasCursor();
    redrawLoops();
    animateLoops();
    return true;
  }

  function moveBackgroundHomologyCordDrag(event) {
    const { surface, drawing, drag } = loopState();
    if (event.currentTarget === refs.canvas && state.backgroundAction !== 'loops') return false;
    if (!surface) return false;
    if (drag && drag.pointerId !== event.pointerId) return true;
    const hit = loopPointer(event);
    if (drag) {
      if (drawing) {
        surface.pen.stroke(hit.pointer);
        redrawLoops();
      } else if (hit.w) drag.hold.w = hit.w;
      else drag.hold.pointer = hit.pointer;
    } else if (!drawing) {
      const hover = pickLoop(hit, event.pointerType === 'touch')?.curve || null;
      if (loopState().hover !== hover) {
        loopState().hover = hover;
        syncMainCanvasCursor();
        redrawLoops();
      }
    }
    return true;
  }

  function finishBackgroundHomologyCordDrag(event) {
    const { surface, drag } = loopState();
    if (!drag || drag.pointerId !== event.pointerId) return false;
    if (event.type === 'pointerup') moveBackgroundHomologyCordDrag(event);
    if (drag.curve) {
      surface.frame(drag.curve, drag.hold);
      drag.curve.held = -1;
    } else closePenLoop(surface);
    loopState().drag = null;
    syncMainCanvasCursor();
    redrawLoops();
    animateLoops();
    return true;
  }

  function closePenLoop(surface) {
    const result = surface.pen.close();
    if (!result) return;
    const {curve,sides} = result, loops = loopState();
    const classText = loops.analysis ? loopClass(surface,loops.analysis,sides) : undefined;
    for (const c of loops.basis) delete c.mark;
    // A replacement counts even if the new loop has the same class and shape.
    loops.strokes = (loops.strokes || 0) + 1;
    loops.drawn = {...curve, original:curve.p.slice(), sides, classText, color:LOOP_INK, still:0};
    loops.drawing = false;
  }

  function drawInputHoleMarkers(ctx, palette) {
    if (!(state.inputHoles instanceof Set) || !state.inputHoles.size || !geometry || !Array.isArray(geometry.cells)) return;
    const tileRadius = geometry.radius;
    const radius = tileRadius * 0.34;
    ctx.save();
    state.inputHoles.forEach((index) => {
      if (!tileExists(index)) return;
      const center = tileCenterPoint(index);
      if (!center) return;
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = Math.max(2, tileRadius * 0.075);
      ctx.shadowColor = 'rgba(17,17,17,0.18)';
      ctx.shadowBlur = Math.max(2, tileRadius * 0.1);
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.stroke();
      ctx.strokeStyle = 'rgba(31,122,140,0.62)';
      ctx.lineWidth = Math.max(1.3, tileRadius * 0.045);
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius * 1.22, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawBackgroundBilliardDirectionArrow(ctx, billiard, radius, scale = 1) {
    if (!billiard || !billiard.position || !billiard.direction) return;
    const arrowLength = normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength) / scale;
    if (arrowLength <= 0) return;
    const tail = {
      x: billiard.position.x,
      y: billiard.position.y
    };
    const head = {
      x: tail.x + billiard.direction.x * arrowLength,
      y: tail.y + billiard.direction.y * arrowLength
    };
    const lineWidth = Math.max(1.6 / scale, radius * 0.045);
    const headLength = Math.min(Math.max(5 / scale, radius * 0.14), arrowLength * 0.46);
    const headHalfAngle = Math.PI / 7;
    const directionAngle = Math.atan2(billiard.direction.y, billiard.direction.x);
    const leftAngle = directionAngle + Math.PI - headHalfAngle;
    const rightAngle = directionAngle + Math.PI + headHalfAngle;
    ctx.save();
    ctx.strokeStyle = BALL_COLOR;
    ctx.fillStyle = BALL_COLOR;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(head.x, head.y);
    ctx.lineTo(
      head.x + Math.cos(leftAngle) * headLength,
      head.y + Math.sin(leftAngle) * headLength
    );
    ctx.lineTo(
      head.x + Math.cos(rightAngle) * headLength,
      head.y + Math.sin(rightAngle) * headLength
    );
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBackgroundBilliardTrail(ctx, billiard, radius) {
    const trail = Array.isArray(billiard.trailPoints) ? billiard.trailPoints : [];
    if (trail.length < 2) return;
    ctx.save();
    ctx.lineWidth = Math.max(1.7, radius * 0.048);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let index = 1; index < trail.length; index += 1) {
      const previous = trail[index - 1];
      const point = trail[index];
      if (point.breakBefore) continue;
      ctx.strokeStyle = backgroundBilliardTrailColor(point.colorMode || previous.colorMode);
      ctx.beginPath();
      ctx.moveTo(previous.x, previous.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function backgroundBilliardTrailColor(mode) {
    return mode === 'purple' ? 'rgba(111,66,193,0.82)' : BALL_COLOR;
  }

  function visibleBackgroundBilliardHits(billiard) {
    const mode = normalizeBackgroundBilliardHitMarkers(state.backgroundBilliardHitMarkers);
    if (mode === 'none') return [];
    const hits = Array.isArray(billiard.hitPoints) ? billiard.hitPoints : [];
    return hits.filter(point => point.kind === 'boundary');
  }

  function drawBackgroundCuspMarker(ctx, vertex, palette, active, hover, displayPositions = null) {
    if (!vertex || !Array.isArray(vertex.corners)) return;
    const radius = geometry.radius;
    const markerScale = normalizeBackgroundCuspMarkerScale(state.backgroundCuspMarkerScale);
    const markerRadius = Math.max(0.8, radius * 0.11 * markerScale);
    const markerStroke = Math.max(0.55, Math.min(radius * 0.025, markerRadius * 0.38));
    const cusp = isBackgroundConeCusp(vertex);
    const positions = Array.isArray(displayPositions) ? displayPositions : backgroundCuspDisplayPositions(vertex);
    ctx.save();
    positions.forEach((entry) => {
      const point = entry.markerPoint || entry.point;
      if (!point) return;
      if (entry.markerPoint && entry.point) {
        ctx.beginPath();
        ctx.moveTo(entry.point.x, entry.point.y);
        ctx.lineTo(point.x, point.y);
        ctx.strokeStyle = cusp ? 'rgba(47,52,55,0.42)' : 'rgba(92,92,92,0.48)';
        ctx.lineWidth = Math.max(0.5, markerStroke * 0.75);
        ctx.stroke();
      }
      ctx.fillStyle = cusp ? 'rgba(255,253,248,0.94)' : 'rgba(128,128,128,0.30)';
      circle(ctx, point.x, point.y, markerRadius * 1.28);
      ctx.strokeStyle = cusp
        ? (active || hover ? 'rgba(47,52,55,0.62)' : 'rgba(47,52,55,0.45)')
        : (active || hover ? 'rgba(92,92,92,0.86)' : 'rgba(92,92,92,0.58)');
      ctx.lineWidth = markerStroke;
      ctx.stroke();
      ctx.fillStyle = cusp ? '#fffdf8' : 'rgba(132,132,132,0.68)';
      circle(ctx, point.x, point.y, markerRadius);
      ctx.strokeStyle = cusp ? '#fffdf8' : 'rgba(255,253,248,0.80)';
      ctx.lineWidth = Math.max(0.45, markerStroke * 0.75);
      ctx.stroke();
      if (active || hover) {
        drawPlainTextLabel(
          ctx,
          point.x,
          point.y - markerRadius * 2.2,
          vertex.label || '',
          cusp ? (active ? '#b23a48' : palette.accent) : '#666666',
          Math.max(8, radius * 0.18)
        );
      }
    });
    ctx.restore();
  }

  function drawBackgroundCuspCornerHighlights(ctx, cusp, palette) {
    const radius = geometry.radius;
    const positions = backgroundCuspDisplayPositions(cusp);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    positions.forEach((entry) => {
      backgroundCuspAngleFans(entry).forEach((fan, index) => {
        drawBackgroundCuspAngleFan(
          ctx,
          fan,
          index % 2 === 0 ? '#b23a48' : '#1f7a8c',
          radius
        );
      });
    });
    ctx.restore();
  }

  function backgroundCuspAngleFans(entry) {
    if (!entry || !entry.point || !Array.isArray(entry.corners)) return [];
    return entry.corners
      .map((corner) => backgroundCuspCornerFan(entry.point, corner))
      .filter(Boolean);
  }

  function backgroundCuspCornerFan(origin, corner) {
    const center = tileCenterPoint(corner && corner.index);
    if (!origin || !center || !corner) return null;
    const lattice = getLattice();
    const vertex = modulo(corner.vertex, lattice.sides);
    const points = tilePoints(center.x, center.y, geometry.radius * 0.96);
    const current = points[vertex];
    const previous = points[modulo(vertex - 1, lattice.sides)];
    const next = points[modulo(vertex + 1, lattice.sides)];
    if (!current || !previous || !next) return null;
    return {
      origin,
      from: normalizeVector(previous.x - current.x, previous.y - current.y, -1, 0),
      to: normalizeVector(next.x - current.x, next.y - current.y, 1, 0)
    };
  }

  function drawBackgroundCuspAngleFan(ctx, fan, color, radius) {
    if (!fan || !fan.origin || !fan.from || !fan.to) return;
    const startAngle = Math.atan2(fan.from.y, fan.from.x);
    const sweep = signedAngleBetween(fan.from, fan.to);
    const fanRadius = Math.max(8, radius * 0.31);
    const innerRadius = Math.max(3.5, radius * 0.08);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(
      fan.origin.x + (fan.from.x * innerRadius),
      fan.origin.y + (fan.from.y * innerRadius)
    );
    ctx.lineTo(
      fan.origin.x + (fan.from.x * fanRadius),
      fan.origin.y + (fan.from.y * fanRadius)
    );
    ctx.arc(
      fan.origin.x,
      fan.origin.y,
      fanRadius,
      startAngle,
      startAngle + sweep,
      sweep < 0
    );
    ctx.lineTo(
      fan.origin.x + (fan.to.x * innerRadius),
      fan.origin.y + (fan.to.y * innerRadius)
    );
    ctx.arc(
      fan.origin.x,
      fan.origin.y,
      innerRadius,
      startAngle + sweep,
      startAngle,
      sweep >= 0
    );
    ctx.closePath();
    ctx.fillStyle = color === '#1f7a8c' ? 'rgba(31,122,140,0.24)' : 'rgba(178,58,72,0.24)';
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1.1, radius * 0.03);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function backgroundCuspDisplayPositions(cusp) {
    if (!cusp || !Array.isArray(cusp.corners) || !geometry) return [];
    const clusters = new Map();
    cusp.corners.forEach((corner) => {
      const point = tileCornerPoint(corner.index, corner.vertex);
      if (!point) return;
      const key = tileCornerLogicalVertexKey(corner.index, corner.vertex);
      let cluster = clusters.get(key);
      if (!cluster) {
        cluster = { displayKey: key, point: { x: point.x, y: point.y }, corners: [] };
        clusters.set(key, cluster);
      }
      cluster.corners.push(corner);
      cluster.point = averagePoints(cluster.corners
        .map((item) => tileCornerPoint(item.index, item.vertex))
        .filter(Boolean));
    });
    return Array.from(clusters.values());
  }

  // Distinct quotient vertices may deliberately occupy the same canvas
  // coordinate (for example, two disconnected vertex-star components around
  // corner-touching removed tiles).  Keep their identity topological, then
  // offset only their markers into their own incident sectors so both remain
  // visible and independently clickable.
  function backgroundCuspDisplayLayout(vertices) {
    const layout = new Map();
    const groups = new Map();
    (Array.isArray(vertices) ? vertices : []).forEach((vertex) => {
      const entries = backgroundCuspDisplayPositions(vertex).map((entry) => ({ ...entry }));
      layout.set(vertex.id, entries);
      entries.forEach((entry) => {
        const key = entry.displayKey || `${Number(entry.point && entry.point.x).toFixed(6)}:${Number(entry.point && entry.point.y).toFixed(6)}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({ vertex, entry });
      });
    });
    groups.forEach((records) => {
      const quotientIds = new Set(records.map((record) => record.vertex.id));
      if (quotientIds.size < 2) return;
      const ordered = records.slice().sort((left, right) => String(left.vertex.id).localeCompare(String(right.vertex.id)));
      const directions = ordered.map((record, index) => backgroundCuspIncidentDirection(
        record.entry,
        (Math.PI * 2 * index) / Math.max(1, ordered.length)
      ));
      let directionsOverlap = false;
      for (let left = 0; left < directions.length; left += 1) {
        for (let right = left + 1; right < directions.length; right += 1) {
          if ((directions[left].x * directions[right].x) + (directions[left].y * directions[right].y) > 0.82) {
            directionsOverlap = true;
          }
        }
      }
      const fallbackStart = Math.atan2(directions[0].y, directions[0].x);
      const offset = Math.max(2.5, Number(geometry && geometry.radius) * 0.14 || 2.5);
      ordered.forEach((record, index) => {
        const direction = directionsOverlap
          ? {
            x: Math.cos(fallbackStart + (Math.PI * 2 * index) / ordered.length),
            y: Math.sin(fallbackStart + (Math.PI * 2 * index) / ordered.length)
          }
          : directions[index];
        record.entry.markerPoint = {
          x: record.entry.point.x + direction.x * offset,
          y: record.entry.point.y + direction.y * offset
        };
      });
    });
    return layout;
  }

  function backgroundCuspIncidentDirection(entry, fallbackAngle = 0) {
    let x = 0;
    let y = 0;
    (entry && Array.isArray(entry.corners) ? entry.corners : []).forEach((corner) => {
      const center = tileCenterPoint(corner.index);
      const point = entry.point;
      if (!center || !point) return;
      const direction = normalizeVector(center.x - point.x, center.y - point.y, 0, 0);
      x += direction.x;
      y += direction.y;
    });
    const length = Math.hypot(x, y);
    return length > 1e-8
      ? { x: x / length, y: y / length }
      : { x: Math.cos(fallbackAngle), y: Math.sin(fallbackAngle) };
  }

  function drawPendingGlueChains(ctx) {
    const chains = state.pendingGlueChains;
    if (!chains && !state.backgroundGlueFlicker) return;
    ctx.save();
    const first = chains ? chains.first || [] : [];
    const second = chains ? chains.second || [] : [];
    const color = pendingGlueColor();
    first.forEach((edge, index) => {
      drawPendingGlueEdge(ctx, edge, color, false);
    });
    second.forEach((edge, index) => {
      drawPendingGlueEdge(ctx, edge, color, true);
    });
    drawBackgroundGlueFlicker(ctx);
    ctx.restore();
  }

  function drawPendingGlueEdge(ctx, edge, color, reverse, alpha = 0.78, widthScale = 1) {
    const segment = boundaryEdgeSegment(edge);
    if (!segment) return;
    const lineWidth = hoverEdgeLineWidth(geometry.radius) * 1.25 * widthScale;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawBackgroundBoundarySegment(ctx, segment);
    drawSegmentArrow(ctx, segment, reverse, color, lineWidth);
    ctx.restore();
  }

  function pendingGlueColor() {
    return gluedBoundaryColor(nextGlueGroup());
  }

  function drawBackgroundGlueFlicker(ctx) {
    const flicker = state.backgroundGlueFlicker;
    if (!flicker || !Array.isArray(flicker.edges) || !flicker.edges.length) return;
    const elapsed = performance.now() - flicker.start;
    const phase = Math.floor((elapsed / flicker.duration) * flicker.flashes * 2);
    if (phase % 2 !== 0) return;
    flicker.edges.forEach((edge) => {
      drawPendingGlueEdge(ctx, edge, '#b23a48', false, 1, 3.2);
    });
  }

  function drawBackgroundBoundaries(ctx) {
    if (!isGluedBoundaryMode()) return;
    const lattice = getLattice();
    const radius = geometry.radius;
    const lineWidth = hoverEdgeLineWidth(radius);
    ctx.save();
    ctx.strokeStyle = '#7c8a88';
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let index = 0; index < state.rows * state.cols; index += 1) {
      if (!tileExists(index)) continue;
      const cell = geometry.cells[index];
      if (!cell) continue;
      for (let dir = 0; dir < lattice.sides; dir += 1) {
        if (!isBackgroundBoundaryEdge(index, dir) || isGluedBoundaryEdge(index, dir)) continue;
        const next = neighbor(cell.row, cell.col, dir, state.rows, state.cols, lattice, state.wrapped);
        if (next) {
          const nextIndex = indexOf(next.row, next.col, state.cols);
          if (tileExists(nextIndex)) {
            if (!hasCutEdgeBetween(index, nextIndex)) continue;
            const nextCell = geometry.cells[nextIndex];
            if (!nextCell) continue;
            pairedTileEdgeSegmentsBetweenCells(cell, nextCell, dir, radius).forEach((edgeSegment) => {
              drawBackgroundBoundarySegment(ctx, edgeSegment);
            });
            continue;
          }
        }
        const segment = edgeSegmentPoints(cell.x, cell.y, dir, radius * 0.96);
        drawBackgroundBoundarySegment(ctx, segment);
      }
    }
    drawGluedBoundaryPairs(ctx);
    ctx.restore();
  }

  function drawGluedBoundaryPairs(ctx) {
    const pairs = cloneGluedEdges();
    if (!pairs.length) return;
    const labels = state.showGlueFlaps ? glueFlapPairLabels(pairs) : [];
    const hover = activeGluedBoundaryHover(pairs);
    if (state.showGlueFlaps) {
      glueFlapIndexedGroups(pairs).forEach((entries, group) => {
        const combined = straightGlueFlapGroupGeometry(entries);
        if (combined) {
          const groupHovered = !!hover && hover.group === group;
          const showTarget = state.glueFlapTargetOnHover === false || groupHovered;
          let fillAlpha = 0.14;
          if (hover && !groupHovered) fillAlpha *= 0.55 / 0.75;
          else if (groupHovered) fillAlpha /= 0.75;
          const color = gluedBoundaryColor(group);
          const options = {
            flapStrokeScale: groupHovered ? 1 : 0.55,
            flapFillAlpha: fillAlpha
          };
          drawGlueFlapShape(ctx, combined.first, color, true, options);
          if (showTarget) drawGlueFlapShape(ctx, combined.second, color, false, options);
          else drawGlueFlapTargetPlaceholder(ctx, combined.second, color, options);
          const representative = entries[0];
          const groupLabel = String(labels[representative.pairIndex] || '').replace(/[a-z]+$/i, '');
          drawGlueFlapLabel(
            ctx,
            combined.first,
            groupLabel,
            color,
            gluePairFirstArrowReversed(representative.pair)
          );
          if (showTarget) {
            drawGlueFlapLabel(
              ctx,
              combined.second,
              groupLabel,
              color,
              gluePairSecondArrowReversed(representative.pair)
            );
          }
          return;
        }
        entries.forEach(({ pair, pairIndex }) => {
          const strokeScale = !hover || group !== hover.group
            ? 0.55
            : (pairIndex === hover.pairIndex ? 1 : 0.75);
          let fillAlpha = 0.14;
          if (hover && group !== hover.group) fillAlpha *= 0.55 / 0.75;
          else if (hover && pairIndex === hover.pairIndex) fillAlpha /= 0.75;
          drawCompletedGluedBoundaryPair(
            ctx,
            pair,
            pairIndex,
            gluedBoundaryColor(group),
            labels[pairIndex],
            {
              flapStrokeScale: strokeScale,
              flapFillAlpha: fillAlpha,
              showFlapTarget: state.glueFlapTargetOnHover === false
                || (!!hover && group === hover.group && pairIndex === hover.pairIndex)
            }
          );
        });
      });
      return;
    }
    pairs.forEach((pair, pairIndex) => {
      const color = gluedBoundaryColor(gluePairGroup(pair, pairIndex));
      drawCompletedGluedBoundaryPair(ctx, pair, pairIndex, color, labels[pairIndex]);
    });
    if (!hover) return;
    pairs.forEach((pair, pairIndex) => {
      if (gluePairGroup(pair, pairIndex) !== hover.group) return;
      const color = gluedBoundaryColor(gluePairGroup(pair, pairIndex));
      const reduced = pairIndex !== hover.pairIndex;
      drawCompletedGluedBoundaryPair(ctx, pair, pairIndex, color, labels[pairIndex], { highlighted: true, reduced });
    });
  }

  function drawCompletedGluedBoundaryPair(ctx, pair, _pairIndex, color, label, options = {}) {
    if (state.showGlueFlaps) {
      drawGlueFlapBoundaryEdge(ctx, pair.first, color, label, gluePairFirstArrowReversed(pair), true, options);
      if (options.showFlapTarget !== false) {
        drawGlueFlapBoundaryEdge(ctx, pair.second, color, label, gluePairSecondArrowReversed(pair), false, options);
      } else {
        drawGlueFlapTargetPlaceholder(ctx, glueFlapGeometry(pair.second, false), color, options);
      }
      return;
    }
    drawGluedBoundaryEdge(ctx, pair.first, color, gluePairFirstArrowReversed(pair), options);
    drawGluedBoundaryEdge(ctx, pair.second, color, gluePairSecondArrowReversed(pair), options);
  }

  function glueFlapPairLabels(pairs = cloneGluedEdges()) {
    const groups = glueFlapIndexedGroups(pairs);
    const labels = [];
    let ordinal = 0;
    groups.forEach((entries) => {
      ordinal += 1;
      entries.forEach(({ pairIndex }, memberIndex) => {
        labels[pairIndex] = entries.length === 1
          ? String(ordinal)
          : `${ordinal}${alphabeticGlueFlapSuffix(memberIndex)}`;
      });
    });
    return labels;
  }

  function glueFlapIndexedGroups(pairs = cloneGluedEdges()) {
    const groups = new Map();
    (Array.isArray(pairs) ? pairs : []).forEach((pair, pairIndex) => {
      const group = gluePairGroup(pair, pairIndex);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push({ pair, pairIndex });
    });
    return groups;
  }

  function alphabeticGlueFlapSuffix(index) {
    let value = Math.max(0, Math.trunc(Number(index) || 0)) + 1;
    let suffix = '';
    while (value > 0) {
      value -= 1;
      suffix = String.fromCharCode(97 + (value % 26)) + suffix;
      value = Math.floor(value / 26);
    }
    return suffix;
  }

  function defaultGlueFlapBaseAngle() {
    return getLattice().shape === 'square' ? 45 : 60;
  }

  function straightGlueFlapGroupGeometry(entries) {
    if (getLattice().shape !== 'square' || !Array.isArray(entries) || entries.length < 2) return null;
    const first = straightGlueFlapGeometry(entries.map((entry) => entry.pair.first), true);
    const second = straightGlueFlapGeometry(entries.map((entry) => entry.pair.second), false);
    return first && second ? { first, second } : null;
  }

  function straightGlueFlapGeometry(edges, outward) {
    const flaps = edges.map((edge) => glueFlapGeometry(edge, outward));
    if (flaps.some((flap) => !flap)) return null;
    const reference = flaps[0];
    const tangent = reference.tangent;
    const normal = reference.normal;
    const origin = reference.segment.start;
    const lineTolerance = Math.max(0.5, geometry.radius * 0.04);
    const gapTolerance = Math.max(3, geometry.radius * 0.18);
    const intervals = [];
    for (const flap of flaps) {
      const tangentAlignment = Math.abs((flap.tangent.x * tangent.x) + (flap.tangent.y * tangent.y));
      const normalAlignment = (flap.normal.x * normal.x) + (flap.normal.y * normal.y);
      if (tangentAlignment < 0.999 || normalAlignment < 0.999) return null;
      const projections = [flap.segment.start, flap.segment.end].map((point) => {
        const dx = point.x - origin.x;
        const dy = point.y - origin.y;
        if (Math.abs((dx * normal.x) + (dy * normal.y)) > lineTolerance) return null;
        return (dx * tangent.x) + (dy * tangent.y);
      });
      if (projections.some((value) => value == null)) return null;
      intervals.push({ min: Math.min(...projections), max: Math.max(...projections) });
    }
    intervals.sort((left, right) => left.min - right.min);
    for (let index = 1; index < intervals.length; index += 1) {
      if (intervals[index].min - intervals[index - 1].max > gapTolerance) return null;
    }
    const min = intervals[0].min;
    const max = intervals[intervals.length - 1].max;
    const length = max - min;
    if (length <= reference.length * 1.25) return null;
    const segment = {
      start: { x: origin.x + (tangent.x * min), y: origin.y + (tangent.y * min) },
      end: { x: origin.x + (tangent.x * max), y: origin.y + (tangent.y * max) }
    };
    const depth = Math.min(...flaps.map((flap) => flap.depth));
    const inset = depth / Math.tan(reference.angle * Math.PI / 180);
    const midpoint = {
      x: (segment.start.x + segment.end.x) / 2,
      y: (segment.start.y + segment.end.y) / 2
    };
    const shortStart = {
      x: segment.start.x + (normal.x * depth) + (tangent.x * inset),
      y: segment.start.y + (normal.y * depth) + (tangent.y * inset)
    };
    const shortEnd = {
      x: segment.end.x + (normal.x * depth) - (tangent.x * inset),
      y: segment.end.y + (normal.y * depth) - (tangent.y * inset)
    };
    return {
      points: [segment.start, segment.end, shortEnd, shortStart],
      segment,
      tangent,
      normal,
      length,
      depth,
      inset,
      angle: reference.angle,
      labelPoint: {
        x: midpoint.x + (normal.x * depth * 0.5),
        y: midpoint.y + (normal.y * depth * 0.5)
      },
      labelWidth: Math.max(0, length - inset * 2)
    };
  }

  function glueFlapGeometry(edge, outward = true) {
    const normalized = cloneBoundaryEdge(edge);
    const segment = boundaryEdgeSegment(normalized);
    const cell = normalized && geometry && geometry.cells[normalized.index];
    if (!segment || !cell) return null;
    const dx = segment.end.x - segment.start.x;
    const dy = segment.end.y - segment.start.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) return null;
    const tangent = { x: dx / length, y: dy / length };
    const midpoint = {
      x: (segment.start.x + segment.end.x) / 2,
      y: (segment.start.y + segment.end.y) / 2
    };
    const normalLength = Math.hypot(midpoint.x - cell.x, midpoint.y - cell.y);
    if (normalLength < 0.001) return null;
    const normalDirection = outward ? 1 : -1;
    const normal = {
      x: ((midpoint.x - cell.x) / normalLength) * normalDirection,
      y: ((midpoint.y - cell.y) / normalLength) * normalDirection
    };
    const angle = defaultGlueFlapBaseAngle();
    const angleRadians = angle * Math.PI / 180;
    const depth = Math.min(
      length * GLUE_FLAP_DEPTH_RATIO,
      length * 0.45 * Math.tan(angleRadians)
    );
    const inset = depth / Math.tan(angleRadians);
    const shortStart = {
      x: segment.start.x + (normal.x * depth) + (tangent.x * inset),
      y: segment.start.y + (normal.y * depth) + (tangent.y * inset)
    };
    const shortEnd = {
      x: segment.end.x + (normal.x * depth) - (tangent.x * inset),
      y: segment.end.y + (normal.y * depth) - (tangent.y * inset)
    };
    return {
      points: [segment.start, segment.end, shortEnd, shortStart],
      segment,
      tangent,
      normal,
      length,
      depth,
      inset,
      angle,
      labelPoint: {
        x: midpoint.x + (normal.x * depth * 0.5),
        y: midpoint.y + (normal.y * depth * 0.5)
      },
      labelWidth: Math.max(0, length - inset * 2)
    };
  }

  function drawGlueFlapBoundaryEdge(ctx, edge, color, label, reverse, outward, options = {}) {
    const flap = glueFlapGeometry(edge, outward);
    if (!flap) return;
    drawGlueFlapShape(ctx, flap, color, outward, options);
    drawGlueFlapLabel(ctx, flap, label, color, reverse);
  }

  function drawGlueFlapShape(ctx, flap, color, outward, options = {}) {
    const fullLineWidth = hoverEdgeLineWidth(geometry.radius) * 1.15;
    const emphasis = clamp(Number(options.flapStrokeScale) || 0.55, 0.55, 1);
    const lineWidth = fullLineWidth * emphasis;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    drawGlueFlapPath(ctx, flap.points);
    if (outward) {
      ctx.globalAlpha = clamp(Number(options.flapFillAlpha) || 0.14, 0.05, 0.35);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 1;
      drawGlueFlapPath(ctx, flap.points);
    }
    ctx.setLineDash(outward ? [] : [Math.max(3, lineWidth * 2.2), Math.max(2, lineWidth * 1.7)]);
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawGlueFlapTargetPlaceholder(ctx, flap, color, options = {}) {
    if (!flap || !flap.segment) return;
    const fullLineWidth = hoverEdgeLineWidth(geometry.radius) * 1.15;
    const emphasis = clamp(Number(options.flapStrokeScale) || 0.55, 0.55, 1);
    const lineWidth = fullLineWidth * emphasis;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash([Math.max(3, lineWidth * 2.2), Math.max(2, lineWidth * 1.7)]);
    ctx.beginPath();
    ctx.moveTo(flap.segment.start.x, flap.segment.start.y);
    ctx.lineTo(flap.segment.end.x, flap.segment.end.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  function drawGlueFlapPath(ctx, points) {
    if (!Array.isArray(points) || points.length < 4) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) ctx.lineTo(points[index].x, points[index].y);
    ctx.closePath();
  }

  function drawGlueFlapLabel(ctx, flap, label, color, reverse) {
    const text = String(label || '');
    if (!text || !flap || !flap.labelPoint) return;
    const maxFontSize = Math.min(geometry.radius * 0.28, flap.depth * 0.72);
    let fontSize = Math.max(0.5, maxFontSize);
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    const metrics = typeof ctx.measureText === 'function' ? ctx.measureText(text) : null;
    const measuredWidth = metrics && Number(metrics.width);
    const maxWidth = flap.labelWidth * 0.82;
    if (Number.isFinite(measuredWidth) && measuredWidth > maxWidth && maxWidth > 0) {
      fontSize *= maxWidth / measuredWidth;
    }
    const cssScale = Number(geometry.cssScale) > 0 ? Number(geometry.cssScale) : 1;
    if (fontSize * cssScale < MIN_GLUE_FLAP_LABEL_CSS_PX || maxWidth <= 0) return;
    ctx.save();
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.translate(flap.labelPoint.x, flap.labelPoint.y);
    ctx.rotate(Math.atan2(flap.tangent.y, flap.tangent.x) + (reverse ? Math.PI : 0));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  function drawGluedBoundaryEdge(ctx, edge, color, reverse, options = {}) {
    const segment = boundaryEdgeSegment(edge);
    if (!segment) return;
    const lineWidth = hoverEdgeLineWidth(geometry.radius) * 1.15;
    ctx.save();
    if (options.highlighted) {
      drawHoverEdgeSegment(ctx, segment, 'rgba(255,255,255,0.95)', lineWidth * (options.reduced ? 2.65 : 4.2));
    }
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawBackgroundBoundarySegment(ctx, segment);
    drawSegmentArrow(ctx, segment, reverse, color, lineWidth);
    ctx.restore();
  }

  function drawSegmentArrow(ctx, segment, reverse, color, lineWidth) {
    const start = reverse ? segment.end : segment.start;
    const end = reverse ? segment.start : segment.end;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length < 0.001) return;
    const ux = dx / length;
    const uy = dy / length;
    const size = Math.max(5.5, geometry.radius * 0.15);
    const tip = {
      x: start.x + dx * 0.62,
      y: start.y + dy * 0.62
    };
    const base = {
      x: tip.x - ux * size,
      y: tip.y - uy * size
    };
    const normal = { x: -uy, y: ux };
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.lineTo(base.x + normal.x * size * 0.46, base.y + normal.y * size * 0.46);
    ctx.lineTo(base.x - normal.x * size * 0.46, base.y - normal.y * size * 0.46);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = Math.max(1, lineWidth * 0.58);
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  function gluedBoundaryColor(pairIndex) {
    return GLUED_BOUNDARY_COLORS[modulo(pairIndex, GLUED_BOUNDARY_COLORS.length)];
  }

  function gluePairGroup(pair, fallback) {
    const group = normalizeGlueGroup(pair && pair.group);
    return group == null ? fallback : group;
  }

  function boundaryEdgeSegment(edge, radiusScale = 0.96) {
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized) return null;
    const cell = geometry.cells[normalized.index];
    if (!cell) return null;
    return edgeSegmentPoints(cell.x, cell.y, normalized.dir, geometry.radius * radiusScale);
  }

  function drawBackgroundBoundarySegment(ctx, segment) {
    ctx.beginPath();
    ctx.moveTo(segment.start.x, segment.start.y);
    ctx.lineTo(segment.end.x, segment.end.y);
    ctx.stroke();
  }

  function drawHoverEdgeSegment(ctx, segment, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(segment.start.x, segment.start.y);
    ctx.lineTo(segment.end.x, segment.end.y);
    ctx.stroke();
  }

  function hoverEdgeLineWidth(radius = geometry.radius) {
    return Math.max(1.8, radius * 0.055);
  }

  function pairedTileEdgeSegmentsBetweenCells(cell, nextCell, dir, radius) {
    const lattice = getLattice();
    return [
      edgeSegmentPoints(cell.x, cell.y, dir, radius * 0.96),
      edgeSegmentPoints(nextCell.x, nextCell.y, lattice.opposite[dir], radius * 0.96)
    ];
  }

  function isBackgroundBoundaryEdge(index, dir) {
    if (!tileExists(index)) return false;
    const lattice = getLattice();
    const row = Math.floor(index / state.cols);
    const col = index % state.cols;
    const next = neighbor(row, col, dir, state.rows, state.cols, lattice, state.wrapped);
    if (!next) return true;
    const nextIndex = indexOf(next.row, next.col, state.cols);
    return !tileExists(nextIndex) || hasCutEdgeBetween(index, nextIndex);
  }

  function drawDragGhost(ctx, palette) {
    if (!state.drag || !state.drag.active || !state.dragPoint) return;
    if (isTileEmpty(state.drag.tile)) return;
    const radius = geometry.radius * 0.88;
    const points = tilePoints(state.dragPoint.x, state.dragPoint.y, radius);

    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    points.forEach((point, pointIndex) => {
      if (pointIndex === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(61,107,79,0.16)';
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 2;
    ctx.fill();
    ctx.stroke();
    if (isDualGraph() && isVertexTileValue(state.drag.tile)) {
      drawGraphTile(ctx, state.dragPoint, state.drag.tile, palette);
    } else {
      drawPipe(ctx, state.dragPoint, state.drag.tile, palette);
    }
    ctx.restore();
  }

  function drawHalfEdgeDecorationLabels(ctx, graphData, palette) {
    if (!graphData || !graphData.legs || !graphData.legs.length) return;
    graphData.legs.forEach((leg) => {
      if (state.decorationHoverHit && state.decorationHoverHit.type === 'half-edge' && state.decorationHoverHit.key === halfEdgeDecorationKey(leg)) {
        drawHalfEdgeDecorationHover(ctx, leg, palette);
      }
      const label = leg.label || halfEdgeDecorationValue(halfEdgeDecorationKey(leg));
      if (!label) return;
      const point = halfEdgeDecorationLabelPoint(leg);
      if (!point) return;
      drawTextBadge(ctx, point.x, point.y, label, palette, Math.max(8, geometry.radius * 0.2));
    });
  }

  function drawHalfEdgeDecorationHover(ctx, leg, palette) {
    const end = halfEdgeDecorationEnd(leg);
    const point = halfEdgeDecorationMarkPoint(leg);
    const cell = end && geometry.cells[end.index];
    if (!point || !cell) return;
    const radius = geometry.radius;
    ctx.save();
    ctx.fillStyle = 'rgba(217,119,6,0.18)';
    circle(ctx, point.x, point.y, Math.max(7, radius * 0.18));
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = Math.max(1.5, radius * 0.04);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    circle(ctx, point.x, point.y, Math.max(3.5, radius * 0.075));
    ctx.strokeStyle = 'rgba(255,253,248,0.95)';
    ctx.lineWidth = Math.max(1, radius * 0.025);
    ctx.stroke();
    ctx.restore();
  }

  function drawTextBadge(ctx, x, y, value, palette, fontSize) {
    const text = String(value || '');
    if (!text) return;
    ctx.save();
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const metrics = ctx.measureText(text);
    const paddingX = Math.max(4, fontSize * 0.36);
    const paddingY = Math.max(2.5, fontSize * 0.24);
    const width = Math.max(fontSize + 5, metrics.width + paddingX * 2);
    const height = Math.max(fontSize + 4, fontSize + paddingY * 2);
    const radius = Math.min(4, height * 0.28);
    const left = x - width / 2;
    const top = y - height / 2;
    roundedRectPath(ctx, left, top, width, height, radius);
    ctx.fillStyle = 'rgba(255,253,248,0.96)';
    ctx.fill();
    ctx.strokeStyle = palette.accent2;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = palette.text;
    ctx.fillText(text, x, y + fontSize * 0.03);
    ctx.restore();
  }

  function drawPlainTextLabel(ctx, x, y, value, color, fontSize, align = 'center', font = null) {
    const text = String(value || '');
    if (!text) return;
    ctx.save();
    ctx.font = font ? `${/^\d+$/.test(text) ? '' : 'italic '}${fontSize}px ${font}` : `700 ${fontSize}px "JetBrains Mono", monospace`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(2.5, fontSize * 0.32);
    ctx.strokeStyle = 'rgba(255,253,248,0.92)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function roundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawPickHoverOverlay(ctx, palette, report) {
    if (!isPickDisplayActive()) return;
    if (state.pickedAnchor) {
      drawPickHitMarkers(ctx, state.pickedAnchor, palette.accent2, 2.4);
    }
    if (state.inputMode === 'pick' && state.pickHoverHit) {
      drawPickHitMarkers(ctx, state.pickHoverHit, palette.accent, 2);
    }
  }

  function drawPickHitMarkers(ctx, hit, color, width) {
    const midpoint = sharedEdgeMidpoint(hit);
    if (!midpoint) return;
    const radius = geometry.radius;

    ctx.save();
    drawPickEdgeMidpoint(ctx, midpoint.x, midpoint.y, radius, color, width);
    ctx.restore();
  }

  function matchingNeighborEdgeMarker(hit) {
    const neighborHit = matchingNeighborEdgeHit(hit);
    if (!neighborHit) return null;
    const nextCell = geometry.cells[neighborHit.index];
    if (!nextCell) return null;
    return {
      x: nextCell.x + neighborHit.offset.x,
      y: nextCell.y + neighborHit.offset.y,
      dir: neighborHit.dir
    };
  }

  function matchingNeighborEdgeHit(hit) {
    const lattice = getLattice();
    const cell = geometry.cells[hit.index];
    if (!cell) return null;
    const next = neighbor(cell.row, cell.col, hit.dir, state.rows, state.cols, lattice, state.wrapped);
    if (!next) return null;
    const nextIndex = indexOf(next.row, next.col, state.cols);
    const opposite = lattice.opposite[hit.dir];
    const nextOffset = drawContinuationOffset({
      index: hit.index,
      offset: hit.offset
    }, hit.dir, nextIndex);
    const nextCell = geometry.cells[nextIndex];
    if (!nextCell) return null;
    return {
      index: nextIndex,
      dir: opposite,
      offset: nextOffset
    };
  }

  function drawPickEdgeMarker(ctx, x, y, dir, radius, color, width) {
    const segment = edgeSegmentPoints(x, y, dir, radius * 0.96);
    drawHoverEdgeSegment(ctx, segment, color, width);
  }

  function edgeMarkerMidpoint(x, y, dir, radius) {
    const segment = edgeSegmentPoints(x, y, dir, radius * 0.96);
    return {
      x: (segment.start.x + segment.end.x) / 2,
      y: (segment.start.y + segment.end.y) / 2
    };
  }

  function sharedEdgeMidpoint(hit) {
    const cell = geometry.cells[hit.index];
    if (!cell) return null;

    const radius = geometry.radius;
    const tile = {
      x: cell.x + hit.offset.x,
      y: cell.y + hit.offset.y
    };
    const points = [edgeMarkerMidpoint(tile.x, tile.y, hit.dir, radius)];
    const neighborMarker = matchingNeighborEdgeMarker(hit);
    if (neighborMarker) {
      points.push(edgeMarkerMidpoint(neighborMarker.x, neighborMarker.y, neighborMarker.dir, radius));
    }
    return averagePoints(points);
  }

  function averagePoints(points) {
    if (!points.length) return null;
    const total = points.reduce((acc, point) => ({
      x: acc.x + point.x,
      y: acc.y + point.y
    }), { x: 0, y: 0 });
    return {
      x: total.x / points.length,
      y: total.y / points.length
    };
  }

  function drawPickEdgeMidpoint(ctx, x, y, radius, color, width = 2) {
    const markerRadius = Math.max(4.2, radius * 0.105) * Math.max(0.85, width / 2);
    ctx.save();
    ctx.fillStyle = 'rgba(255,253,248,0.96)';
    circle(ctx, x, y, markerRadius);
    ctx.fillStyle = color;
    circle(ctx, x, y, Math.max(2.2, markerRadius * 0.55));
    ctx.restore();
  }

  function drawPreviewOverlay(ctx, palette, report) {
    if (state.inputMode !== 'draw' || !isDrawGestureAction() || !state.drawPreviewHit) return;
    // A click on a knot tile acts on that tile, so no edge is offered there.
    if (!drawState && !isDualGraph() && !isTileEmpty(state.tiles[state.drawPreviewHit.index])) return;
    if (drawState && drawState.current) {
      drawDrawShadeOverlay(ctx, palette, report, state.drawPreviewHit);
    }
    drawPreviewEdges(ctx, palette, state.drawPreviewHit);
  }

  function drawPreviewEdges(ctx, palette, hit) {
    const cell = geometry.cells[hit.index];
    if (!cell) return;

    const radius = geometry.radius;
    const tile = {
      x: cell.x + hit.offset.x,
      y: cell.y + hit.offset.y
    };

    if (hit.graphVertex) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,253,248,0.96)';
      circle(ctx, tile.x, tile.y, Math.max(5.2, radius * 0.13));
      ctx.fillStyle = palette.accent;
      circle(ctx, tile.x, tile.y, Math.max(2.8, radius * 0.07));
      ctx.restore();
      return;
    }

    const markers = [{ x: tile.x, y: tile.y, dir: hit.dir }];
    const neighborMarker = matchingNeighborEdgeMarker(hit);
    if (neighborMarker) markers.push(neighborMarker);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const markerWidth = hoverEdgeLineWidth(radius);
    markers.forEach((marker) => {
      drawPickEdgeMarker(
        ctx,
        marker.x,
        marker.y,
        marker.dir,
        radius,
        palette.accent,
        markerWidth
      );
    });

    ctx.restore();
  }

  function drawDrawShadeOverlay(ctx, palette, report, hit) {
    const cell = geometry.cells[hit.index];
    if (!cell || !hit.point) return;

    if (hit.graphAnchor || hit.graphVertex) {
      drawDualGraphShadeOverlay(ctx, palette, report, hit);
      return;
    }

    const radius = geometry.radius;
    const tile = {
      x: cell.x + hit.offset.x,
      y: cell.y + hit.offset.y
    };
    const edge = edgePoint(tile.x, tile.y, hit.dir, edgeConnectionDistance(radius));
    const pointer = hit.point;
    const distance = Math.hypot(pointer.x - edge.x, pointer.y - edge.y);
    if (!Number.isFinite(distance) || distance < 1.5) return;

    const color = drawShadeColor(hit, report, palette);
    const pipeWidth = Math.max(5, radius * 0.17);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = pipeWidth * 2.4;
    drawPerpendicularShadePath(ctx, edge, pointer, hit.dir, radius);
    ctx.stroke();

    ctx.globalAlpha = 0.34;
    ctx.lineWidth = pipeWidth * 0.82;
    drawPerpendicularShadePath(ctx, edge, pointer, hit.dir, radius);
    ctx.stroke();
    ctx.restore();
  }

  function drawDualGraphShadeOverlay(ctx, palette, report, hit) {
    const cell = geometry.cells[hit.index];
    if (!cell || !hit.point) return;
    const radius = geometry.radius;
    const tile = {
      x: cell.x + hit.offset.x,
      y: cell.y + hit.offset.y
    };
    const projection = hit.graphAnchor
      ? dualGraphSpokeProjectionFromPoint(hit.point, hit, hit.dir)
      : null;
    const start = projection
      ? (hit.graphAnchor === 'edge' ? projection.edge : projection.center)
      : tile;
    const end = projection ? projection.point : hit.point;
    const distance = Math.hypot(end.x - start.x, end.y - start.y);
    if (!Number.isFinite(distance) || distance < 1.5) return;

    const pipeWidth = Math.max(5, radius * 0.17);
    const color = drawShadeColor(hit, report, palette);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = pipeWidth * 2.4;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();

    ctx.globalAlpha = 0.34;
    ctx.lineWidth = pipeWidth * 0.82;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawShadeColor(hit, report, palette) {
    if (isDualGraph()) return GRAPH_COLOR;
    const tile = normalizeTile(state.tiles[hit.index]);
    const pairIndex = tile.findIndex((pair) => pair[0] === hit.dir || pair[1] === hit.dir);
    if (pairIndex < 0) return palette.accent;

    const theme = getMosaicTheme(palette);
    if (state.colorComponents && report && report.arcComponents && report.arcComponents[hit.index]) {
      return componentPipeColor(report.arcComponents[hit.index][pairIndex], theme);
    }
    return theme.pipe;
  }

  function drawPerpendicularShadePath(ctx, start, end, dir, radius) {
    const angle = getLattice().angles[dir];
    const baseTangent = { x: Math.cos(angle), y: Math.sin(angle) };
    const normal = { x: -baseTangent.y, y: baseTangent.x };
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const distanceSq = (dx * dx) + (dy * dy);
    const normalProjection = (dx * normal.x) + (dy * normal.y);

    ctx.beginPath();
    ctx.moveTo(start.x, start.y);

    if (distanceSq < 0.001 || Math.abs(normalProjection) < 0.001) {
      const distance = Math.sqrt(distanceSq);
      const controlDistance = Math.max(radius * 0.28, distance * 0.45);
      const tangentSign = ((dx * baseTangent.x) + (dy * baseTangent.y)) < 0 ? -1 : 1;
      ctx.quadraticCurveTo(
        start.x + (baseTangent.x * tangentSign * controlDistance),
        start.y + (baseTangent.y * tangentSign * controlDistance),
        end.x,
        end.y
      );
      return;
    }

    const signedRadius = distanceSq / (2 * normalProjection);
    const center = {
      x: start.x + (normal.x * signedRadius),
      y: start.y + (normal.y * signedRadius)
    };
    const arcRadius = Math.abs(signedRadius);
    if (!Number.isFinite(arcRadius) || arcRadius < 0.001 || arcRadius > radius * 12) {
      const distance = Math.sqrt(distanceSq);
      const controlDistance = Math.max(radius * 0.28, distance * 0.45);
      const tangentSign = ((dx * baseTangent.x) + (dy * baseTangent.y)) < 0 ? -1 : 1;
      ctx.quadraticCurveTo(
        start.x + (baseTangent.x * tangentSign * controlDistance),
        start.y + (baseTangent.y * tangentSign * controlDistance),
        end.x,
        end.y
      );
      return;
    }

    const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
    const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
    const clockwise = moduloAngle(endAngle - startAngle);
    const anticlockwise = moduloAngle(startAngle - endAngle);
    ctx.arc(center.x, center.y, arcRadius, startAngle, endAngle, anticlockwise < clockwise);
  }

  function applyViewTransform(ctx) {
    const cx = geometry.width / 2;
    const cy = geometry.height / 2;
    ctx.translate(cx + state.viewX, cy + state.viewY);
    ctx.scale(state.viewScale, state.viewScale);
    ctx.translate(-cx, -cy);
  }

  function getBoardCopyOffsets() {
    if (!isPeriodicWrappedView()) return [{ x: 0, y: 0, copyCol: 0, copyRow: 0 }];
    const range = getPeriodicRange();
    const offsets = [];
    for (let row = -range; row <= range; row += 1) {
      for (let col = -range; col <= range; col += 1) {
        if (row === 0 && col === 0) continue;
        offsets.push(copyOffset(col, row));
      }
    }
    offsets.push(copyOffset(0, 0));
    return offsets;
  }

  function getPeriodicRange() {
    if (!geometry) return 1;
    const periodA = Math.hypot(geometry.periodA.x, geometry.periodA.y);
    const periodB = Math.hypot(geometry.periodB.x, geometry.periodB.y);
    const minPeriod = Math.max(1, Math.min(periodA, periodB));
    return Math.min(4, Math.max(1, Math.ceil(Math.max(geometry.width, geometry.height) / (minPeriod * state.viewScale)) + 1));
  }

  function copyOffset(col, row) {
    return {
      x: (col * geometry.periodA.x) + (row * geometry.periodB.x),
      y: (col * geometry.periodA.y) + (row * geometry.periodB.y),
      copyCol: col,
      copyRow: row
    };
  }

  function copyOffsetRecord(offset) {
    const copy = copyCoordsFromOffset(offset);
    return {
      x: offset && Number.isFinite(offset.x) ? offset.x : 0,
      y: offset && Number.isFinite(offset.y) ? offset.y : 0,
      copyCol: copy.copyCol,
      copyRow: copy.copyRow
    };
  }

  function copyCoordsFromOffset(offset) {
    if (!offset) return { copyCol: 0, copyRow: 0 };
    if (Number.isInteger(offset.copyCol) && Number.isInteger(offset.copyRow)) {
      return { copyCol: offset.copyCol, copyRow: offset.copyRow };
    }
    if (!geometry) return { copyCol: 0, copyRow: 0 };
    const a = geometry.periodA;
    const b = geometry.periodB;
    const det = (a.x * b.y) - (a.y * b.x);
    if (Math.abs(det) < 0.0001) return { copyCol: 0, copyRow: 0 };
    const x = Number.isFinite(offset.x) ? offset.x : 0;
    const y = Number.isFinite(offset.y) ? offset.y : 0;
    return {
      copyCol: Math.round(((x * b.y) - (y * b.x)) / det),
      copyRow: Math.round(((a.x * y) - (a.y * x)) / det)
    };
  }

  function drawTile(ctx, index, report, palette, offset = null, pickedLift = null) {
    const cell = geometry.cells[index];
    if (!cell) return;
    const radius = geometry.radius;
    const exists = tileExists(index);
    const tile = state.tiles[index];
    const mask = tileToMask(tile);
    const hasTile = exists && !isTileEmpty(tile);
    const points = tilePoints(cell.x, cell.y, radius * 0.96);
    const isDragTarget = !!state.drag && index === state.dragPreviewIndex;
    const isDragSource = exists && !!state.drag && state.drag.active && state.drag.type === 'canvas' && state.drag.sourceIndex === index;
    const displayTile = isDragTarget && !isTileEmpty(state.drag.tile) ? state.drag.tile : tile;
    const arcComponents = !isDragTarget && report.arcComponents
      ? report.arcComponents[index]
      : null;
    const spokeComponents = !isDragTarget && report.spokeComponents
      ? report.spokeComponents[index]
      : null;
    const isHover = exists && (isTilingMode() || (state.inputMode === 'draw' && !isDrawGestureAction()))
      && index === state.hoverIndex;
    const isDecorationHover = isDecorationMode() && index === state.hoverIndex;
    const isBackgroundHover = isGluedBoundaryMode() && state.inputMode === 'background' && index === state.hoverIndex;

    ctx.beginPath();
    points.forEach((point, pointIndex) => {
      if (pointIndex === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = !exists
      ? '#e6e0d6'
      : (isDragTarget ? 'rgba(61,107,79,0.12)' : (isDragSource ? '#eee7dd' : (hasTile ? '#fffdf8' : '#f8f5ee')));
    ctx.strokeStyle = (isHover || isDecorationHover || isBackgroundHover || isDragTarget) ? palette.accent : palette.border;
    ctx.lineWidth = (isHover || isDecorationHover || isBackgroundHover || isDragTarget) ? 2 : 1;
    ctx.fill();
    ctx.stroke();

    if (!exists) {
      drawRemovedTileMark(ctx, cell, palette);
      if (state.showCoords) drawCellLabel(ctx, cell, palette);
      return;
    }

    if (shouldDrawSeifertSurfaceTile(displayTile)) {
      drawSeifertSurfaceTile(ctx, cell, displayTile, radius);
    }

    const drawTileLinework = shouldDrawSeifertBackground();
    if (drawTileLinework && isDualGraph() && isVertexTileValue(displayTile)) {
      drawGraphTile(ctx, cell, displayTile, palette, null, spokeComponents, {
        tileIndex: index,
        copy: offset,
        pickedLift
      });
      if (!isDragTarget && !isDragSource) {
        drawVertexDecoration(ctx, cell, vertexDecorationValue(index), palette, radius);
      }
    } else if (drawTileLinework) {
      drawPipe(ctx, cell, displayTile, palette, null, arcComponents, {
        tileIndex: index,
        copy: offset,
        pickedLift
      });
    }

    if (drawTileLinework && state.showErrors && !isDragTarget) drawOpenEndMarks(ctx, index, cell, mask, palette);
    if (state.showCoords) drawCellLabel(ctx, cell, palette);
  }

  function drawRemovedTileMark(ctx, cell, palette) {
    if (!isGluedBoundaryMode()) return;
    const radius = geometry.radius;
    ctx.save();
    ctx.strokeStyle = palette.muted;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = Math.max(1, radius * 0.035);
    ctx.beginPath();
    ctx.moveTo(cell.x - radius * 0.18, cell.y - radius * 0.18);
    ctx.lineTo(cell.x + radius * 0.18, cell.y + radius * 0.18);
    ctx.moveTo(cell.x + radius * 0.18, cell.y - radius * 0.18);
    ctx.lineTo(cell.x - radius * 0.18, cell.y + radius * 0.18);
    ctx.stroke();
    ctx.restore();
  }

  function drawVertexDecoration(ctx, cell, value, palette, radius) {
    if (!value) return;
    drawNumberBadge(ctx, cell.x, cell.y, value, clamp(radius * 0.42, 9, 17), Math.max(7, radius * 0.18));
  }

  function drawNumberBadge(ctx, x, y, value, fontSize, minRadius) {
    if (!value) return;
    const text = String(value);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
    const metrics = ctx.measureText(text);
    const badgeRadius = Math.max(minRadius, metrics.width / 2 + Math.max(3, fontSize * 0.26), fontSize * 0.68);
    ctx.beginPath();
    ctx.arc(x, y, badgeRadius, 0, Math.PI * 2);
    ctx.fillStyle = '#111111';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, x, y + fontSize * 0.03);
    ctx.restore();
  }

  function shouldDrawSeifertSurfaceTile(tile) {
    return !!(
      canShowSeifertSurface()
      && state.showSeifertSurface
      && !isTileEmpty(tile)
      && (isVertexTileValue(tile) || normalizeTile(tile).length)
    );
  }

  function shouldDrawSeifertBackground() {
    return !(canShowSeifertSurface() && state.showSeifertSurface && !state.showSeifertBackground);
  }

  function drawSeifertSurfaceTile(ctx, cell, tile, radius) {
    if (isVertexTileValue(tile)) drawSeifertSurfaceDisk(ctx, cell, tile, radius);
    else drawSeifertSurfaceBands(ctx, cell, tile, radius);
  }

  function seifertBandPixelWidth(radius) {
    return Math.max(6, radius * normalizeSeifertBandWidth(state.seifertBandWidth));
  }

  function seifertSurfaceOutlineWidth(radius) {
    return Math.max(0.65, radius * 0.016);
  }

  function seifertSurfaceFillColor() {
    return normalizeSeifertSurfaceColor(state.seifertSurfaceColor);
  }

  function seifertSurfaceStrokeColor(alpha = 0.62) {
    return colorWithAlpha(darkenHexColor(seifertSurfaceFillColor(), 0.58), alpha);
  }

  function drawSeifertSurfaceBands(ctx, cell, tile, radius) {
    const arcs = normalizeTile(tile);
    if (!arcs.length) return;
    const bandWidth = seifertBandPixelWidth(radius);
    const outlineWidth = seifertSurfaceOutlineWidth(radius);

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    arcs.forEach((pair) => {
      const path = getArcPath(cell, pair, radius);
      if (path) drawSeifertSurfaceBandRibbon(ctx, path, bandWidth, outlineWidth);
    });
    ctx.restore();
  }

  function drawSeifertSurfaceDisk(ctx, cell, tile, radius) {
    const dirs = normalizeVertexTile(tile);
    const points = seifertSurfaceBoundaryPoints(cell, dirs, radius);
    if (points.length < 2) {
      drawSeifertSurfaceCore(ctx, cell, radius, seifertDiskFallbackRadius(radius));
      return;
    }
    drawSeifertSurfaceArcDisk(ctx, cell, points, radius);
  }

  function seifertSurfaceBoundaryPoints(cell, dirs, radius) {
    if (!dirs.length) return [];
    const bandWidth = seifertBandPixelWidth(radius);
    const edgeDistance = edgeConnectionDistance(radius);
    const sideHalf = seifertSurfaceSideHalfLength(radius);
    const halfWidth = clamp(bandWidth * 0.5, radius * 0.05, sideHalf * 0.9);
    const lattice = getLattice();
    const points = [];
    dirs.forEach((dir) => {
      const normalized = normalizeDir(dir, lattice.sides);
      const angle = lattice.angles[normalized];
      const center = edgePoint(cell.x, cell.y, normalized, edgeDistance);
      const tangent = { x: -Math.sin(angle), y: Math.cos(angle) };
      [-1, 1].forEach((side) => {
        const x = center.x + tangent.x * halfWidth * side;
        const y = center.y + tangent.y * halfWidth * side;
        points.push({
          x,
          y,
          dir: normalized,
          edgeCenter: center,
          edgeTangent: tangent,
          angle: moduloAngle(Math.atan2(y - cell.y, x - cell.x))
        });
      });
    });
    return points.sort((left, right) => left.angle - right.angle);
  }

  function seifertSurfaceSideHalfLength(radius) {
    const lattice = getLattice();
    const points = tilePoints(0, 0, radius, lattice);
    if (lattice.shape === 'square') return radius;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) * 0.5;
  }

  function drawSeifertSurfaceArcDisk(ctx, cell, points, radius) {
    if (points.length === 2 && points[0].dir === points[1].dir) {
      drawSeifertSurfaceSingleMouthDisk(ctx, cell, points[0], points[1], radius);
      return;
    }
    const segments = points.map((current, index) => ({
      current,
      next: points[(index + 1) % points.length],
      segment: seifertSurfaceBoundarySegment(cell, current, points[(index + 1) % points.length])
    }));
    ctx.save();
    ctx.fillStyle = seifertSurfaceFillColor();
    ctx.strokeStyle = seifertSurfaceStrokeColor();
    ctx.lineWidth = seifertSurfaceOutlineWidth(radius);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    segments.forEach(({ current, next, segment }) => appendSeifertSurfaceBoundarySegment(ctx, current, next, segment));
    ctx.closePath();
    ctx.fill();
    segments.forEach(({ current, next, segment }) => {
      if (segment.edgeCoincident) return;
      ctx.beginPath();
      ctx.moveTo(current.x, current.y);
      appendSeifertSurfaceBoundarySegment(ctx, current, next, segment);
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawSeifertSurfaceSingleMouthDisk(ctx, cell, current, next, radius) {
    const segment = seifertSameEdgeSemicircle(cell, current, next);
    if (!segment) {
      drawSeifertSurfaceCore(ctx, cell, radius, seifertDiskFallbackRadius(radius));
      return;
    }
    ctx.save();
    ctx.fillStyle = seifertSurfaceFillColor();
    ctx.strokeStyle = seifertSurfaceStrokeColor();
    ctx.lineWidth = seifertSurfaceOutlineWidth(radius);
    ctx.beginPath();
    ctx.moveTo(current.x, current.y);
    ctx.arc(segment.center.x, segment.center.y, segment.radius, segment.startAngle, segment.endAngle, segment.anticlockwise);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(segment.center.x, segment.center.y, segment.radius, segment.startAngle, segment.endAngle, segment.anticlockwise);
    ctx.stroke();
    ctx.restore();
  }

  function seifertSurfaceBoundarySegment(cell, current, next) {
    if (current.dir === next.dir) {
      return { type: 'line', edgeCoincident: true };
    }
    const guide = seifertSurfaceBoundaryGuidePoint(cell, current, next);
    const circle = seifertSurfacePerpendicularCircle(current, next, guide);
    return circle || { type: 'line', edgeCoincident: false };
  }

  function appendSeifertSurfaceBoundarySegment(ctx, current, next, segment) {
    if (!segment || segment.type === 'line') {
      ctx.lineTo(next.x, next.y);
      return;
    }
    appendSeifertSurfaceArcSegment(ctx, current, next, segment);
  }

  function appendSeifertSurfaceArcSegment(ctx, current, next, circle) {
    const startAngle = Math.atan2(current.y - circle.center.y, current.x - circle.center.x);
    const endAngle = Math.atan2(next.y - circle.center.y, next.x - circle.center.x);
    const guideAngle = Math.atan2(circle.guide.y - circle.center.y, circle.guide.x - circle.center.x);
    const ccwHasGuide = angleOnCircularSweep(startAngle, endAngle, guideAngle, false);
    const cwHasGuide = angleOnCircularSweep(startAngle, endAngle, guideAngle, true);
    const anticlockwise = cwHasGuide && !ccwHasGuide;
    ctx.arc(circle.center.x, circle.center.y, circle.radius, startAngle, endAngle, anticlockwise);
  }

  function seifertSurfacePerpendicularCircle(current, next, guide) {
    const tangentA = current.edgeTangent || edgeTangentFromDir(current.dir);
    const tangentB = next.edgeTangent || edgeTangentFromDir(next.dir);

    const center = lineIntersection(current, tangentA, next, tangentB);
    if (!center) return null;
    const radiusA = Math.hypot(current.x - center.x, current.y - center.y);
    const radiusB = Math.hypot(next.x - center.x, next.y - center.y);
    const tolerance = Math.max(0.5, geometry.radius * 0.015);
    if (
      Number.isFinite(radiusA)
      && Number.isFinite(radiusB)
      && radiusA >= 0.001
      && Math.abs(radiusA - radiusB) <= tolerance
      && radiusA <= geometry.radius * 16
    ) {
      return { type: 'arc', center, radius: (radiusA + radiusB) * 0.5, guide };
    }
    return null;
  }

  function edgeTangentFromDir(dir) {
    const angle = getLattice().angles[normalizeDir(dir, getLattice().sides)];
    return { x: -Math.sin(angle), y: Math.cos(angle) };
  }

  function seifertSurfaceBoundaryGuidePoint(cell, current, next) {
    const gap = moduloAngle(next.angle - current.angle);
    const lattice = getLattice();
    const mouthGap = Math.PI / lattice.sides;
    if (current.dir === next.dir && gap <= mouthGap) return current.edgeCenter;
    return { x: cell.x, y: cell.y };
  }

  function angleOnCircularSweep(startAngle, endAngle, testAngle, anticlockwise) {
    const sweep = anticlockwise
      ? moduloAngle(startAngle - endAngle)
      : moduloAngle(endAngle - startAngle);
    const offset = anticlockwise
      ? moduloAngle(startAngle - testAngle)
      : moduloAngle(testAngle - startAngle);
    return offset <= sweep + 0.0001;
  }

  function drawSeifertSurfaceBandRibbon(ctx, path, bandWidth, outlineWidth) {
    if (path.type === 'line') {
      drawSeifertSurfaceLineRibbon(ctx, path, bandWidth, outlineWidth);
    } else if (path.type === 'arc') {
      drawSeifertSurfaceCircularRibbon(ctx, path, bandWidth, outlineWidth);
    } else {
      drawSeifertSurfaceQuadraticRibbon(ctx, path, bandWidth, outlineWidth);
    }
  }

  function drawSeifertSurfaceLineRibbon(ctx, path, bandWidth, outlineWidth) {
    const halfWidth = bandWidth / 2;
    const tangent = normalizeVector(path.end.x - path.start.x, path.end.y - path.start.y, 1, 0);
    const normal = { x: -tangent.y, y: tangent.x };
    const startLeft = offsetPoint(path.start, normal, halfWidth);
    const endLeft = offsetPoint(path.end, normal, halfWidth);
    const endRight = offsetPoint(path.end, normal, -halfWidth);
    const startRight = offsetPoint(path.start, normal, -halfWidth);

    ctx.beginPath();
    ctx.moveTo(startLeft.x, startLeft.y);
    ctx.lineTo(endLeft.x, endLeft.y);
    ctx.lineTo(endRight.x, endRight.y);
    ctx.lineTo(startRight.x, startRight.y);
    ctx.closePath();
    ctx.fillStyle = seifertSurfaceFillColor();
    ctx.fill();
    ctx.strokeStyle = seifertSurfaceStrokeColor();
    ctx.lineWidth = outlineWidth;
    ctx.beginPath();
    ctx.moveTo(startLeft.x, startLeft.y);
    ctx.lineTo(endLeft.x, endLeft.y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(startRight.x, startRight.y);
    ctx.lineTo(endRight.x, endRight.y);
    ctx.stroke();
  }

  function drawSeifertSurfaceCircularRibbon(ctx, path, bandWidth, outlineWidth) {
    const halfWidth = bandWidth / 2;
    const innerRadius = Math.max(0.5, path.arcRadius - halfWidth);
    const outerRadius = path.arcRadius + halfWidth;

    ctx.beginPath();
    ctx.arc(path.center.x, path.center.y, outerRadius, path.startAngle, path.endAngle, path.anticlockwise);
    ctx.arc(path.center.x, path.center.y, innerRadius, path.endAngle, path.startAngle, !path.anticlockwise);
    ctx.closePath();
    ctx.fillStyle = seifertSurfaceFillColor();
    ctx.fill();
    ctx.strokeStyle = seifertSurfaceStrokeColor();
    ctx.lineWidth = outlineWidth;
    ctx.beginPath();
    ctx.arc(path.center.x, path.center.y, outerRadius, path.startAngle, path.endAngle, path.anticlockwise);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(path.center.x, path.center.y, innerRadius, path.startAngle, path.endAngle, path.anticlockwise);
    ctx.stroke();
  }

  function drawSeifertSurfaceQuadraticRibbon(ctx, path, bandWidth, outlineWidth) {
    const samples = sampleQuadraticRibbon(path, bandWidth / 2, 18);
    if (!samples.left.length || !samples.right.length) return;
    ctx.beginPath();
    samples.left.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    for (let index = samples.right.length - 1; index >= 0; index -= 1) {
      const point = samples.right[index];
      ctx.lineTo(point.x, point.y);
    }
    ctx.closePath();
    ctx.fillStyle = seifertSurfaceFillColor();
    ctx.fill();
    ctx.strokeStyle = seifertSurfaceStrokeColor();
    ctx.lineWidth = outlineWidth;
    strokeSeifertSurfacePolyline(ctx, samples.left);
    strokeSeifertSurfacePolyline(ctx, samples.right);
  }

  function strokeSeifertSurfacePolyline(ctx, points) {
    if (!points.length) return;
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
  }

  function sampleQuadraticRibbon(path, halfWidth, steps) {
    const left = [];
    const right = [];
    const count = Math.max(2, Math.round(steps));
    for (let index = 0; index <= count; index += 1) {
      const t = index / count;
      const point = quadraticPoint(path.start, path.control, path.end, t);
      const tangent = quadraticTangent(path.start, path.control, path.end, t);
      const normal = normalizeVector(-tangent.y, tangent.x, 0, 1);
      left.push(offsetPoint(point, normal, halfWidth));
      right.push(offsetPoint(point, normal, -halfWidth));
    }
    return { left, right };
  }

  function quadraticPoint(start, control, end, t) {
    const u = 1 - t;
    return {
      x: (u * u * start.x) + (2 * u * t * control.x) + (t * t * end.x),
      y: (u * u * start.y) + (2 * u * t * control.y) + (t * t * end.y)
    };
  }

  function quadraticTangent(start, control, end, t) {
    return {
      x: (2 * (1 - t) * (control.x - start.x)) + (2 * t * (end.x - control.x)),
      y: (2 * (1 - t) * (control.y - start.y)) + (2 * t * (end.y - control.y))
    };
  }

  function offsetPoint(point, normal, distance) {
    return {
      x: point.x + normal.x * distance,
      y: point.y + normal.y * distance
    };
  }

  function seifertSameEdgeSemicircle(cell, current, next) {
    const center = {
      x: (current.x + next.x) / 2,
      y: (current.y + next.y) / 2
    };
    const radius = Math.hypot(current.x - next.x, current.y - next.y) / 2;
    if (!Number.isFinite(radius) || radius < 0.001) return null;
    const startAngle = Math.atan2(current.y - center.y, current.x - center.x);
    const endAngle = Math.atan2(next.y - center.y, next.x - center.x);
    const guideAngle = Math.atan2(cell.y - center.y, cell.x - center.x);
    const ccwHasGuide = angleOnCircularSweep(startAngle, endAngle, guideAngle, false);
    const cwHasGuide = angleOnCircularSweep(startAngle, endAngle, guideAngle, true);
    return {
      type: 'arc',
      center,
      radius,
      startAngle,
      endAngle,
      anticlockwise: cwHasGuide && !ccwHasGuide
    };
  }

  function seifertDiskFallbackRadius(radius) {
    return clamp(seifertBandPixelWidth(radius) * 0.82, radius * 0.18, radius * 0.55);
  }

  function drawSeifertSurfaceCore(ctx, cell, radius, coreRadius) {
    ctx.save();
    ctx.fillStyle = seifertSurfaceFillColor();
    ctx.strokeStyle = seifertSurfaceStrokeColor();
    ctx.lineWidth = seifertSurfaceOutlineWidth(radius);
    ctx.beginPath();
    ctx.arc(cell.x, cell.y, coreRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function analyzeSeifertSurface() {
    const lattice = getLattice();
    const radius = geometry && geometry.radius ? geometry.radius : 24;
    const pieces = [];
    const mouths = [];
    const mouthByPort = new Map();
    const surfaceParent = [];
    const surfaceRank = [];
    const boundaryParent = [];
    const boundaryRank = [];
    const boundaryEdges = [];
    const gluePairs = [];
    let disks = 0;
    let bands = 0;

    const addSurfacePiece = (kind, index, data = {}) => {
      const id = pieces.length;
      pieces.push({ id, kind, index, mouths: [], ...data });
      surfaceParent[id] = id;
      surfaceRank[id] = 0;
      if (kind === 'disk') disks += 1;
      if (kind === 'band') bands += 1;
      return pieces[id];
    };

    const addBoundaryNode = (pieceId, point = null) => {
      const id = boundaryParent.length;
      boundaryParent[id] = id;
      boundaryRank[id] = 0;
      return { id, pieceId, point };
    };

    const addMouth = (piece, dir) => {
      const normalized = normalizeDir(dir, lattice.sides);
      const negative = seifertMouthEndpointPoint(piece.index, normalized, -1, radius);
      const positive = seifertMouthEndpointPoint(piece.index, normalized, 1, radius);
      const mouth = {
        id: mouths.length,
        pieceId: piece.id,
        index: piece.index,
        dir: normalized,
        glued: false,
        partner: null,
        nodes: {
          '-1': addBoundaryNode(piece.id, negative).id,
          '1': addBoundaryNode(piece.id, positive).id
        },
        points: {
          '-1': negative,
          '1': positive
        }
      };
      mouths.push(mouth);
      piece.mouths.push(mouth);
      const key = seifertPortKey(mouth.index, mouth.dir);
      if (!mouthByPort.has(key)) mouthByPort.set(key, []);
      mouthByPort.get(key).push(mouth);
      return mouth;
    };

    const addBoundaryEdge = (left, right, pieceId, geometry = null) => {
      boundaryEdges.push({ left, right, pieceId, geometry });
      union(boundaryParent, boundaryRank, left, right);
    };

    for (let index = 0; index < state.tiles.length; index += 1) {
      if (!tileExists(index) || isTileEmpty(state.tiles[index])) continue;
      const tile = state.tiles[index];
      if (isVertexTileValue(tile)) {
        const piece = addSurfacePiece('disk', index, {
          dirs: normalizeVertexTile(tile)
        });
        piece.dirs.forEach((dir) => addMouth(piece, dir));
        continue;
      }
      normalizeTile(tile).forEach((pair, pairIndex) => {
        const cell = geometry && geometry.cells ? geometry.cells[index] : null;
        const piece = addSurfacePiece('band', index, {
          pair,
          pairIndex,
          path: cell ? getArcPath(cell, pair, radius) : null
        });
        addMouth(piece, pair[0]);
        addMouth(piece, pair[1]);
      });
    }

    mouths.forEach((mouth) => {
      if (mouth.glued) return;
      const next = connectedSurfaceNeighbor(mouth.index, mouth.dir, lattice);
      if (!next) return;
      const candidates = mouthByPort.get(seifertPortKey(next.index, next.dir)) || [];
      const partner = candidates.find((candidate) => candidate.id !== mouth.id && !candidate.glued);
      if (!partner) return;
      mouth.glued = true;
      partner.glued = true;
      mouth.partner = partner.id;
      partner.partner = mouth.id;
      gluePairs.push({ left: mouth.pieceId, right: partner.pieceId });
      union(surfaceParent, surfaceRank, mouth.pieceId, partner.pieceId);
      seifertGlueBoundaryMouths(mouth, partner, boundaryParent, boundaryRank);
    });

    pieces.forEach((piece) => {
      if (piece.kind === 'disk') {
        addSeifertDiskBoundaryEdges(piece, addBoundaryNode, addBoundaryEdge, radius);
      } else {
        addSeifertBandBoundaryEdges(piece, addBoundaryEdge, radius);
      }
    });

    const componentStats = new Map();
    pieces.forEach((piece) => {
      const root = find(surfaceParent, piece.id);
      if (!componentStats.has(root)) {
        componentStats.set(root, {
          root,
          pieces: 0,
          disks: 0,
          bands: 0,
          glues: 0,
          openEnds: 0,
          boundaryComponents: 0,
          eulerCharacteristic: 0,
          genus: null
        });
      }
      const stats = componentStats.get(root);
      stats.pieces += 1;
      if (piece.kind === 'disk') stats.disks += 1;
      if (piece.kind === 'band') stats.bands += 1;
    });

    gluePairs.forEach((pair) => {
      const root = find(surfaceParent, pair.left);
      const stats = componentStats.get(root);
      if (stats) stats.glues += 1;
    });

    mouths.forEach((mouth) => {
      if (mouth.glued) return;
      const root = find(surfaceParent, mouth.pieceId);
      const stats = componentStats.get(root);
      if (stats) stats.openEnds += 1;
    });

    const boundaryRootToSurfaceRoot = new Map();
    const boundaryRootToIndex = new Map();
    boundaryEdges.forEach((edge) => {
      const boundaryRoot = find(boundaryParent, edge.left);
      if (!boundaryRootToIndex.has(boundaryRoot)) boundaryRootToIndex.set(boundaryRoot, boundaryRootToIndex.size);
      if (!boundaryRootToSurfaceRoot.has(boundaryRoot)) {
        boundaryRootToSurfaceRoot.set(boundaryRoot, find(surfaceParent, edge.pieceId));
      }
    });
    boundaryRootToSurfaceRoot.forEach((surfaceRoot) => {
      const stats = componentStats.get(surfaceRoot);
      if (stats) stats.boundaryComponents += 1;
    });

    const components = Array.from(componentStats.values()).map((stats) => {
      stats.eulerCharacteristic = stats.pieces - stats.glues;
      stats.genus = numericTopologyInvariant((2 - stats.boundaryComponents - stats.eulerCharacteristic) / 2);
      return stats;
    });

    const eulerCharacteristic = components.reduce((total, item) => total + item.eulerCharacteristic, 0);
    const genus = components.length
      ? numericTopologyInvariant(components.reduce((total, item) => total + (Number(item.genus) || 0), 0))
      : null;
    const boundaryComponents = components.reduce((total, item) => total + item.boundaryComponents, 0);
    const openEnds = components.reduce((total, item) => total + item.openEnds, 0);

    return {
      active: pieces.length,
      disks,
      bands,
      gluedMouths: gluePairs.length,
      openEnds,
      components: components.length,
      connected: pieces.length > 0 && components.length === 1,
      boundaryComponents,
      eulerCharacteristic,
      genus,
      orientable: true,
      componentGenus: components.map((item) => item.genus),
      componentStats: components,
      boundaryColors: Array.from({ length: boundaryComponents }, (_, index) => seifertBoundaryColor(index)),
      boundarySegments: boundaryEdges
        .filter((edge) => edge.geometry)
        .map((edge) => ({
          ...edge.geometry,
          boundary: boundaryRootToIndex.get(find(boundaryParent, edge.left)) || 0
        })),
      status: pieces.length === 0 ? 'empty' : (openEnds ? 'open' : 'closed')
    };
  }

  function addSeifertDiskBoundaryEdges(piece, addBoundaryNode, addBoundaryEdge, radius) {
    if (!piece.mouths.length) {
      const node = addBoundaryNode(piece.id, null).id;
      addBoundaryEdge(node, node, piece.id, seifertIsolatedDiskBoundaryGeometry(piece, radius));
      return;
    }
    const lattice = getLattice();
    const mouthGap = Math.PI / lattice.sides;
    const points = [];
    piece.mouths.forEach((mouth) => {
      [-1, 1].forEach((side) => {
        const point = mouth.points[String(side)] || seifertMouthEndpointPoint(piece.index, mouth.dir, side, radius);
        const coordinate = point || { x: 0, y: 0 };
        points.push({
          ...coordinate,
          dir: mouth.dir,
          side,
          mouth,
          node: mouth.nodes[String(side)],
          angle: seifertBoundaryPointAngle(piece.index, point)
        });
      });
    });
    points.sort((left, right) => left.angle - right.angle);
    points.forEach((current, index) => {
      const next = points[(index + 1) % points.length];
      const gap = moduloAngle(next.angle - current.angle);
      const mouthInterval = current.mouth === next.mouth && gap <= mouthGap + 0.0001;
      if (!mouthInterval || !current.mouth.glued) {
        addBoundaryEdge(
          current.node,
          next.node,
          piece.id,
          mouthInterval ? null : seifertDiskBoundaryGeometry(piece, current, next)
        );
      }
    });
  }

  function addSeifertBandBoundaryEdges(piece, addBoundaryEdge, radius) {
    if (piece.mouths.length < 2) return;
    const left = piece.mouths[0];
    const right = piece.mouths[1];
    const sidePairs = seifertBandBoundarySidePairs(piece, left, right, radius);
    sidePairs.forEach((pair) => {
      addBoundaryEdge(
        left.nodes[String(pair.leftSide)],
        right.nodes[String(pair.rightSide)],
        piece.id,
        seifertBandSideGeometry(piece.path, pair.pathSide, radius)
      );
    });
    piece.mouths.forEach((mouth) => {
      if (!mouth.glued) addBoundaryEdge(mouth.nodes['-1'], mouth.nodes['1'], piece.id);
    });
  }

  function seifertBandBoundarySidePairs(piece, left, right, radius) {
    const path = piece.path;
    if (!path) return [
      { leftSide: -1, rightSide: -1, pathSide: -1 },
      { leftSide: 1, rightSide: 1, pathSide: 1 }
    ];
    const halfWidth = seifertMouthHalfWidth(radius);
    const startNormal = seifertPathNormal(path, false);
    const endNormal = seifertPathNormal(path, true);
    return [-1, 1].map((side) => ({
      leftSide: seifertNearestMouthSide(left, offsetPoint(path.start, startNormal, halfWidth * side)),
      rightSide: seifertNearestMouthSide(right, offsetPoint(path.end, endNormal, halfWidth * side)),
      pathSide: side
    }));
  }

  function seifertPathNormal(path, atEnd) {
    let tangent = { x: 1, y: 0 };
    if (path.type === 'line') {
      tangent = normalizeVector(path.end.x - path.start.x, path.end.y - path.start.y, 1, 0);
    } else if (path.type === 'arc') {
      const angle = atEnd ? path.endAngle : path.startAngle;
      tangent = path.anticlockwise
        ? { x: Math.sin(angle), y: -Math.cos(angle) }
        : { x: -Math.sin(angle), y: Math.cos(angle) };
    } else {
      tangent = atEnd
        ? normalizeVector(path.end.x - path.control.x, path.end.y - path.control.y, 1, 0)
        : normalizeVector(path.control.x - path.start.x, path.control.y - path.start.y, 1, 0);
    }
    return normalizeVector(-tangent.y, tangent.x, 0, 1);
  }

  function seifertIsolatedDiskBoundaryGeometry(piece, radius) {
    const cell = geometry && geometry.cells ? geometry.cells[piece.index] : null;
    if (!cell) return null;
    return {
      type: 'circle',
      x: cell.x,
      y: cell.y,
      radius: seifertDiskFallbackRadius(radius)
    };
  }

  function seifertDiskBoundaryGeometry(piece, current, next) {
    const cell = geometry && geometry.cells ? geometry.cells[piece.index] : null;
    if (!cell) return null;
    if (current.dir === next.dir) return seifertSameEdgeSemicircle(cell, current, next);
    const segment = seifertSurfaceBoundarySegment(cell, current, next);
    if (segment && segment.type === 'arc') {
      const startAngle = Math.atan2(current.y - segment.center.y, current.x - segment.center.x);
      const endAngle = Math.atan2(next.y - segment.center.y, next.x - segment.center.x);
      const guideAngle = Math.atan2(segment.guide.y - segment.center.y, segment.guide.x - segment.center.x);
      const ccwHasGuide = angleOnCircularSweep(startAngle, endAngle, guideAngle, false);
      const cwHasGuide = angleOnCircularSweep(startAngle, endAngle, guideAngle, true);
      return {
        type: 'arc',
        center: segment.center,
        radius: segment.radius,
        startAngle,
        endAngle,
        anticlockwise: cwHasGuide && !ccwHasGuide
      };
    }
    return {
      type: 'line',
      start: { x: current.x, y: current.y },
      end: { x: next.x, y: next.y }
    };
  }

  function seifertBandSideGeometry(path, side, radius) {
    if (!path) return null;
    return {
      type: 'polyline',
      points: sampleSeifertPathSide(path, seifertMouthHalfWidth(radius) * side, 24)
    };
  }

  function sampleSeifertPathSide(path, offset, steps) {
    const points = [];
    const count = Math.max(2, Math.round(steps));
    for (let index = 0; index <= count; index += 1) {
      const t = index / count;
      const point = seifertPathPoint(path, t);
      const tangent = seifertPathTangent(path, t);
      const normal = normalizeVector(-tangent.y, tangent.x, 0, 1);
      points.push(offsetPoint(point, normal, offset));
    }
    return points;
  }

  function seifertPathPoint(path, t) {
    if (path.type === 'line') {
      return {
        x: path.start.x + (path.end.x - path.start.x) * t,
        y: path.start.y + (path.end.y - path.start.y) * t
      };
    }
    if (path.type === 'arc') {
      const sweep = path.anticlockwise
        ? -moduloAngle(path.startAngle - path.endAngle)
        : moduloAngle(path.endAngle - path.startAngle);
      const angle = path.startAngle + sweep * t;
      return {
        x: path.center.x + Math.cos(angle) * path.arcRadius,
        y: path.center.y + Math.sin(angle) * path.arcRadius
      };
    }
    return quadraticPoint(path.start, path.control, path.end, t);
  }

  function seifertPathTangent(path, t) {
    if (path.type === 'line') return normalizeVector(path.end.x - path.start.x, path.end.y - path.start.y, 1, 0);
    if (path.type === 'arc') {
      const sweep = path.anticlockwise
        ? -moduloAngle(path.startAngle - path.endAngle)
        : moduloAngle(path.endAngle - path.startAngle);
      const angle = path.startAngle + sweep * t;
      return path.anticlockwise
        ? { x: Math.sin(angle), y: -Math.cos(angle) }
        : { x: -Math.sin(angle), y: Math.cos(angle) };
    }
    return quadraticTangent(path.start, path.control, path.end, t);
  }

  function seifertGlueBoundaryMouths(left, right, boundaryParent, boundaryRank) {
    const used = new Set();
    [-1, 1].forEach((side) => {
      const match = seifertNearestMouthSide(right, left.points[String(side)], used);
      used.add(match);
      union(boundaryParent, boundaryRank, left.nodes[String(side)], right.nodes[String(match)]);
    });
  }

  function seifertNearestMouthSide(mouth, point, used = null) {
    let best = null;
    [-1, 1].forEach((side) => {
      if (used && used.has(side)) return;
      const endpoint = mouth.points[String(side)];
      const distance = endpoint && point ? Math.hypot(endpoint.x - point.x, endpoint.y - point.y) : Math.abs(side);
      if (!best || distance < best.distance) best = { side, distance };
    });
    return best ? best.side : 1;
  }

  function seifertMouthEndpointPoint(index, dir, side, radius) {
    const cell = geometry && geometry.cells ? geometry.cells[index] : null;
    if (!cell) return null;
    const normalized = normalizeDir(dir, getLattice().sides);
    const angle = getLattice().angles[normalized];
    const center = edgePoint(cell.x, cell.y, normalized, edgeConnectionDistance(radius));
    const tangent = { x: -Math.sin(angle), y: Math.cos(angle) };
    const halfWidth = seifertMouthHalfWidth(radius);
    return {
      x: center.x + tangent.x * halfWidth * side,
      y: center.y + tangent.y * halfWidth * side
    };
  }

  function seifertMouthHalfWidth(radius) {
    const sideHalf = seifertSurfaceSideHalfLength(radius);
    return clamp(seifertBandPixelWidth(radius) * 0.5, radius * 0.05, sideHalf * 0.9);
  }

  function seifertBoundaryPointAngle(index, point) {
    const cell = geometry && geometry.cells ? geometry.cells[index] : null;
    if (!cell || !point) return 0;
    return moduloAngle(Math.atan2(point.y - cell.y, point.x - cell.x));
  }

  function seifertPortKey(index, dir) {
    return `${index}:${normalizeDir(dir, getLattice().sides)}`;
  }

  function seifertBoundaryColor(index) {
    return SEIFERT_BOUNDARY_COLOR_PALETTE[modulo(index, SEIFERT_BOUNDARY_COLOR_PALETTE.length)];
  }

  function updateSeifertSurfaceChart() {
    if (!refs.seifertStats) return;
    const visible = canShowSeifertSurface() && !!state.showSeifertSurface;
    const analysis = visible ? analyzeSeifertSurface() : null;
    const stats = refs.seifertStats;
    if (!analysis || !analysis.active) {
      if (stats.pieces) stats.pieces.textContent = '-';
      if (stats.components) stats.components.textContent = '-';
      if (stats.connected) {
        stats.connected.textContent = '-';
        stats.connected.classList.remove('mosaic-status-good', 'mosaic-status-bad');
      }
      if (stats.boundary) stats.boundary.textContent = '-';
      if (stats.openEnds) {
        stats.openEnds.textContent = '-';
        stats.openEnds.classList.remove('mosaic-status-good', 'mosaic-status-bad');
      }
      if (stats.genusEuler) stats.genusEuler.textContent = '-';
      if (stats.boundaryColors) {
        stats.boundaryColors.hidden = true;
        stats.boundaryColors.innerHTML = '';
      }
      return;
    }
    if (stats.pieces) stats.pieces.textContent = `${analysis.disks} disk${analysis.disks === 1 ? '' : 's'}, ${analysis.bands} band${analysis.bands === 1 ? '' : 's'}`;
    if (stats.components) stats.components.textContent = String(analysis.components);
    if (stats.connected) {
      stats.connected.textContent = analysis.connected ? 'yes' : 'no';
      stats.connected.classList.toggle('mosaic-status-good', !!analysis.connected);
      stats.connected.classList.toggle('mosaic-status-bad', !analysis.connected);
    }
    if (stats.boundary) stats.boundary.textContent = String(analysis.boundaryComponents);
    if (stats.openEnds) {
      stats.openEnds.textContent = String(analysis.openEnds);
      stats.openEnds.classList.toggle('mosaic-status-good', analysis.openEnds === 0);
      stats.openEnds.classList.toggle('mosaic-status-bad', analysis.openEnds > 0);
    }
    if (stats.genusEuler) stats.genusEuler.textContent = `(${formatSeifertGenus(analysis)}, ${formatTopologyNumber(analysis.eulerCharacteristic)})`;
    if (stats.boundaryColors) {
      stats.boundaryColors.hidden = !(state.colorSeifertBoundaries && analysis.boundaryComponents > 1);
      stats.boundaryColors.innerHTML = state.colorSeifertBoundaries
        ? analysis.boundaryColors.map((color, index) => `<span class="mosaic-boundary-chip" style="--boundary-color: ${escapeHtmlAttribute(color)}" title="boundary ${index + 1}"></span>`).join('')
        : '';
    }
  }

  function formatSeifertGenus(analysis) {
    if (!analysis || analysis.genus == null) return '?';
    if (analysis.componentGenus && analysis.componentGenus.length > 1) {
      return `${formatTopologyNumber(analysis.genus)} total`;
    }
    return formatTopologyNumber(analysis.genus);
  }

  function drawSeifertBoundaryComponents(ctx) {
    if (!(canShowSeifertSurface() && state.showSeifertSurface && state.colorSeifertBoundaries)) return;
    const analysis = analyzeSeifertSurface();
    if (!analysis.boundarySegments || !analysis.boundarySegments.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(seifertSurfaceOutlineWidth(geometry.radius) * 1.6, 1.25);
    analysis.boundarySegments.forEach((segment) => {
      ctx.strokeStyle = seifertBoundaryColor(segment.boundary || 0);
      drawSeifertBoundarySegment(ctx, segment);
    });
    ctx.restore();
  }

  function drawSeifertBoundarySegment(ctx, segment) {
    if (!segment) return;
    ctx.beginPath();
    if (segment.type === 'circle') {
      ctx.arc(segment.x, segment.y, segment.radius, 0, Math.PI * 2);
    } else if (segment.type === 'arc') {
      ctx.arc(segment.center.x, segment.center.y, segment.radius, segment.startAngle, segment.endAngle, segment.anticlockwise);
    } else if (segment.type === 'polyline') {
      if (!segment.points || !segment.points.length) return;
      segment.points.forEach((point, index) => {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
    } else if (segment.type === 'line') {
      ctx.moveTo(segment.start.x, segment.start.y);
      ctx.lineTo(segment.end.x, segment.end.y);
    } else {
      return;
    }
    ctx.stroke();
  }

  function drawPipe(ctx, cell, tile, palette, radiusOverride = null, arcComponents = null, drawMeta = null) {
    const radius = radiusOverride || geometry.radius;
    const arcs = normalizeTile(tile);
    if (!arcs.length) return;
    const theme = getMosaicTheme(palette);
    const pipeWidth = Math.max(5, radius * 0.17);

    ctx.save();
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';

    arcs.forEach((pair, index) => {
      const componentIndex = arcComponents ? arcComponents[index] : null;
      const strokeScale = componentStrokeScale(componentIndex);
      const pipeAlpha = componentPipeAlpha(componentIndex, drawMeta, index);
      const currentPipeWidth = pipeWidth * strokeScale;
      const currentGapWidth = currentPipeWidth + Math.max(4, radius * 0.09);
      ctx.save();
      ctx.globalAlpha *= pipeAlpha;
      if (index > 0) {
        ctx.strokeStyle = '#fffdf8';
        ctx.lineWidth = currentGapWidth;
        drawArcPath(ctx, cell, pair, radius);
      }
      const pipeColor = isDualGraph() ? GRAPH_COLOR : componentPipeColor(componentIndex, theme);
      ctx.strokeStyle = pipeColor;
      ctx.fillStyle = pipeColor;
      ctx.lineWidth = currentPipeWidth;
      drawArcPath(ctx, cell, pair, radius);
      ctx.restore();
    });
    ctx.restore();
  }

  function drawGraphTile(ctx, cell, tile, palette, radiusOverride = null, spokeComponents = null, drawMeta = null) {
    if (isTileEmpty(tile)) return;
    const radius = radiusOverride || geometry.radius;
    const spokes = normalizeVertexTile(tile);
    const theme = getMosaicTheme(palette);
    const pipeWidth = Math.max(5, radius * 0.17);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    spokes.forEach((dir, index) => {
      const componentIndex = spokeComponents ? spokeComponents[index] : null;
      const strokeScale = componentStrokeScale(componentIndex);
      const pipeAlpha = componentPipeAlpha(componentIndex, drawMeta, index);
      const end = edgePoint(cell.x, cell.y, dir, edgeConnectionDistance(radius));
      ctx.save();
      ctx.globalAlpha *= pipeAlpha;
      ctx.strokeStyle = GRAPH_COLOR;
      ctx.lineWidth = pipeWidth * strokeScale;
      ctx.beginPath();
      ctx.moveTo(cell.x, cell.y);
      ctx.lineTo(end.x, end.y);
      ctx.stroke();
      ctx.restore();
    });

    ctx.fillStyle = theme.pipe;
    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = Math.max(2, radius * 0.055);
    circle(ctx, cell.x, cell.y, Math.max(4.4, radius * 0.11));
    ctx.stroke();
    ctx.restore();
  }

  function componentStrokeScale(componentIndex) {
    if (!isPickDisplayActive() || state.pickedComponent == null || componentIndex == null || componentIndex < 0) {
      return 1;
    }
    return componentIndex === state.pickedComponent ? 1.22 : 0.34;
  }

  function componentPipeAlpha(componentIndex, drawMeta, pairIndex) {
    if (
      !isPickDisplayActive()
      || !state.wrapped
      || state.pickedComponent == null
      || componentIndex !== state.pickedComponent
      || !drawMeta
      || !drawMeta.pickedLift
    ) {
      return 1;
    }
    const copy = copyCoordsFromOffset(drawMeta.copy);
    const key = liftedArcKey(copy.copyCol, copy.copyRow, drawMeta.tileIndex, pairIndex);
    return drawMeta.pickedLift.has(key) ? 1 : PICK_UNCONNECTED_LIFT_ALPHA;
  }

  function buildPickedLiftContext(report, offsets) {
    if (
      isDualGraph()
      ||
      !isPickDisplayActive()
      || !state.wrapped
      || !isPeriodicWrappedView()
      || state.pickedComponent == null
      || !state.pickedAnchor
      || !report.arcComponents
    ) {
      return null;
    }

    const anchorArc = connectedArcAtEdgeHit(state.pickedAnchor, report);
    if (!anchorArc) return null;

    const anchorCopy = copyCoordsFromOffset(anchorArc.offset);
    const bounds = liftedCopyBounds(offsets, anchorCopy);
    return traceLiftedComponent(anchorArc.index, anchorArc.pairIndex, anchorCopy, bounds);
  }

  function traceLiftedComponent(anchorIndex, anchorPairIndex, anchorCopy, bounds) {
    const selected = new Set();
    const queued = new Set();
    const queue = [{
      index: anchorIndex,
      pairIndex: anchorPairIndex,
      copyCol: anchorCopy.copyCol,
      copyRow: anchorCopy.copyRow
    }];

    while (queue.length) {
      const current = queue.shift();
      if (!copyWithinBounds(current, bounds)) continue;

      const key = liftedArcKey(current.copyCol, current.copyRow, current.index, current.pairIndex);
      if (queued.has(key)) continue;
      queued.add(key);
      selected.add(key);

      const tile = normalizeTile(state.tiles[current.index]);
      const pair = tile[current.pairIndex];
      if (!pair) continue;

      pair.forEach((dir) => {
        const next = liftedNeighbor(current.index, dir, current.copyCol, current.copyRow);
        if (!next || !copyWithinBounds(next, bounds)) return;
        const nextTile = normalizeTile(state.tiles[next.index]);
        const nextPairIndex = nextTile.findIndex((candidate) => candidate[0] === next.dir || candidate[1] === next.dir);
        if (nextPairIndex < 0) return;
        queue.push({
          index: next.index,
          pairIndex: nextPairIndex,
          copyCol: next.copyCol,
          copyRow: next.copyRow
        });
      });
    }

    return selected;
  }

  function liftedNeighbor(index, dir, copyCol, copyRow) {
    const lattice = getLattice();
    const row = Math.floor(index / state.cols);
    const col = index % state.cols;
    const next = neighbor(row, col, dir, state.rows, state.cols, lattice, true);
    if (!next) return null;
    const nextIndex = indexOf(next.row, next.col, state.cols);
    const nextOffset = drawContinuationOffset({
      index,
      offset: copyOffset(copyCol, copyRow)
    }, dir, nextIndex);
    const nextCopy = copyCoordsFromOffset(nextOffset);
    return {
      index: nextIndex,
      dir: lattice.opposite[dir],
      copyCol: nextCopy.copyCol,
      copyRow: nextCopy.copyRow
    };
  }

  function liftedCopyBounds(offsets, anchorCopy) {
    const bounds = offsets.reduce((acc, offset) => {
      const copy = copyCoordsFromOffset(offset);
      acc.minCol = Math.min(acc.minCol, copy.copyCol);
      acc.maxCol = Math.max(acc.maxCol, copy.copyCol);
      acc.minRow = Math.min(acc.minRow, copy.copyRow);
      acc.maxRow = Math.max(acc.maxRow, copy.copyRow);
      return acc;
    }, {
      minCol: anchorCopy.copyCol,
      maxCol: anchorCopy.copyCol,
      minRow: anchorCopy.copyRow,
      maxRow: anchorCopy.copyRow
    });
    bounds.minCol -= 1;
    bounds.maxCol += 1;
    bounds.minRow -= 1;
    bounds.maxRow += 1;
    return bounds;
  }

  function copyWithinBounds(copy, bounds) {
    return copy.copyCol >= bounds.minCol
      && copy.copyCol <= bounds.maxCol
      && copy.copyRow >= bounds.minRow
      && copy.copyRow <= bounds.maxRow;
  }

  function liftedArcKey(copyCol, copyRow, index, pairIndex) {
    return `${copyCol}:${copyRow}:${index}:${pairIndex}`;
  }

  function drawOpenEndMarks(ctx, index, cell, mask, palette) {
    const radius = geometry.radius;
    const lattice = getLattice();
    for (let dir = 0; dir < lattice.sides; dir += 1) {
      if (!(mask & (1 << dir))) continue;
      if (hasMatchingConnection(index, dir)) continue;
      const point = edgePoint(cell.x, cell.y, dir, edgeConnectionDistance(radius));
      ctx.fillStyle = palette.accent2;
      circle(ctx, point.x, point.y, Math.max(3, radius * 0.08));
    }
  }

  function componentPipeColor(componentIndex, theme) {
    if (!state.colorComponents || componentIndex == null || componentIndex < 0) return theme.pipe;
    if (componentIndex < COMPONENT_COLOR_PALETTE.length) return COMPONENT_COLOR_PALETTE[componentIndex];
    const generatedIndex = componentIndex - COMPONENT_COLOR_PALETTE.length;
    while (state.componentColors.length <= generatedIndex) {
      state.componentColors.push(randomComponentColor());
    }
    return state.componentColors[generatedIndex];
  }

  function randomComponentColor() {
    const hue = Math.floor(Math.random() * 360);
    const saturation = 62 + Math.floor(Math.random() * 22);
    const lightness = 32 + Math.floor(Math.random() * 16);
    return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
  }

  function drawCellLabel(ctx, cell, palette) {
    ctx.save();
    ctx.fillStyle = palette.muted;
    ctx.font = `${Math.max(9, geometry.radius * 0.23)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${cell.row + 1},${cell.col + 1}`, cell.x, cell.y + geometry.radius * 0.5);
    ctx.restore();
  }

  function drawLock(ctx, cell, palette) {
    const radius = geometry.radius;
    const size = Math.max(8, radius * 0.22);
    const x = cell.x - size / 2;
    const y = cell.y - size / 2;
    ctx.save();
    ctx.strokeStyle = palette.muted;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.rect(x, y + size * 0.28, size, size * 0.62);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cell.x, y + size * 0.28, size * 0.32, Math.PI, 0);
    ctx.stroke();
    ctx.restore();
  }

  function drawTilePreview(canvas, tile) {
    const ctx = canvas.getContext('2d');
    const palette = getPalette();
    const lattice = getLattice();
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = 24;
    const points = lattice.shape === 'square'
      ? squarePoints(cx, cy, radius * 0.86)
      : hexPoints(cx, cy, radius * 0.88, lattice);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.beginPath();
    points.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = '#fffdf8';
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.fill();
    ctx.stroke();

    if (isDualGraph() && isVertexTileValue(tile)) drawGraphTile(ctx, { x: cx, y: cy }, tile, palette, radius);
    else drawPipe(ctx, { x: cx, y: cy }, tile, palette, radius);
  }

  function isOverCanvas(clientX, clientY) {
    const rect = refs.canvas.getBoundingClientRect();
    return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
  }

  function updateDragPreview(clientX, clientY) {
    const overCanvas = isOverCanvas(clientX, clientY);
    const nextIndex = overCanvas ? hitTest(clientX, clientY) : -1;
    const hadPoint = !!state.dragPoint;
    state.dragPoint = overCanvas ? clientPointToLogical(clientX, clientY) : null;
    if (nextIndex !== state.dragPreviewIndex || state.dragPoint || hadPoint) {
      state.dragPreviewIndex = nextIndex;
      draw(analyze());
    }
  }

  function startTileDragGhost(clientX, clientY, tile, sourceElement = null) {
    clearTileDragGhost();
    if (isTileEmpty(tile)) return;
    tileDragSource = sourceElement;
    if (tileDragSource) tileDragSource.classList.add('dragging');

    const ghost = document.createElement('div');
    ghost.className = 'tile-drag-ghost';
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    ghost.appendChild(canvas);
    document.body.appendChild(ghost);
    tileDragGhost = ghost;
    document.body.classList.add('tile-dragging');
    drawTilePreview(canvas, tile);
    moveTileDragGhost(clientX, clientY);
  }

  function moveTileDragGhost(clientX, clientY) {
    if (!tileDragGhost) return;
    if (isOverCanvas(clientX, clientY)) {
      tileDragGhost.style.display = 'none';
      return;
    }
    tileDragGhost.style.display = '';
    tileDragGhost.style.left = `${clientX}px`;
    tileDragGhost.style.top = `${clientY}px`;
  }

  function clearTileDragGhost() {
    if (tileDragSource) tileDragSource.classList.remove('dragging');
    tileDragSource = null;
    if (tileDragGhost) tileDragGhost.remove();
    tileDragGhost = null;
    if (document.body) document.body.classList.remove('tile-dragging');
  }

  function clearEditorDrag() {
    const hadPreview = state.dragPreviewIndex >= 0 || !!state.dragPoint;
    clearTileDragGhost();
    state.drag = null;
    state.dragPoint = null;
    state.dragPreviewIndex = -1;
    if (hadPreview) draw(analyze());
  }

  function hitTest(clientX, clientY, options = {}) {
    if (!geometry) return -1;
    const includeRemoved = !!options.includeRemoved;
    const radiusScale = Number.isFinite(Number(options.radiusScale)) ? Number(options.radiusScale) : 0.96;
    const point = state.wrapped
      ? screenPointToWorld(clientPointToLogical(clientX, clientY))
      : clientPointToLogical(clientX, clientY);
    const offsets = state.wrapped ? getBoardCopyOffsets() : [{ x: 0, y: 0 }];

    for (const offset of offsets) {
      const x = point.x - offset.x;
      const y = point.y - offset.y;
      for (let index = 0; index < geometry.cells.length; index += 1) {
        if (!includeRemoved && !tileExists(index)) continue;
        const cell = geometry.cells[index];
        if (!cell) continue;
        const radius = geometry.radius * radiusScale;
        if (Math.abs(x - cell.x) > radius || Math.abs(y - cell.y) > radius) continue;
        if (pointInPolygon({ x, y }, tilePoints(cell.x, cell.y, radius))) return index;
      }
    }
    return -1;
  }

  function tileHitTest(clientX, clientY, radiusScale = 0.96) {
    if (!geometry) return null;
    return tileHitAtBoardPoint(clientPointToBoardPoint(clientX, clientY), radiusScale);
  }

  function edgeHitTest(clientX, clientY, minDistanceRatio = 0.42) {
    if (!geometry) return null;
    return edgeHitAtBoardPoint(clientPointToBoardPoint(clientX, clientY), minDistanceRatio);
  }

  function sharedEdgeHitTest(clientX, clientY) {
    if (!geometry) return null;
    return sharedEdgeHitAtBoardPoint(clientPointToBoardPoint(clientX, clientY));
  }

  function boundaryEdgeHitTest(clientX, clientY) {
    if (!geometry) return null;
    return boundaryEdgeHitAtBoardPoint(clientPointToBoardPoint(clientX, clientY));
  }

  function backgroundCuspHitTest(clientX, clientY) {
    if (!geometry || !shouldShowBackgroundCusps()) return null;
    return backgroundCuspHitAtBoardPoint(clientPointToBoardPoint(clientX, clientY));
  }

  function updateDrawPreviewFromPoint(clientX, clientY, redraw = true) {
    if (state.inputMode !== 'draw' || !isDrawGestureAction()) return false;
    const hit = dualGraphDrawPreviewHit(clientX, clientY) || edgeHitTest(clientX, clientY, 0);
    if (hit) hit.point = clientPointToBoardPoint(clientX, clientY);
    return setDrawPreviewHit(hit, redraw);
  }

  function dualGraphDrawPreviewHit(clientX, clientY) {
    if (!isDualGraph() || state.drawAction !== 'edge') return null;
    const hit = tileHitTest(clientX, clientY, 1.02);
    if (!hit || !isVertexTileValue(state.tiles[hit.index])) return null;

    const point = clientPointToBoardPoint(clientX, clientY);
    const cell = geometry.cells[hit.index];
    if (!cell) return null;
    const tile = {
      x: cell.x + hit.offset.x,
      y: cell.y + hit.offset.y
    };
    const dx = point.x - tile.x;
    const dy = point.y - tile.y;
    const dir = nearestDirectionFromVector(dx, dy);
    const normalizedDir = dir < 0 ? 0 : dir;
    const edge = edgePoint(tile.x, tile.y, normalizedDir, edgeConnectionDistance(geometry.radius));
    const centerDistance = Math.hypot(dx, dy);
    const edgeDistance = Math.hypot(point.x - edge.x, point.y - edge.y);
    const graphVertex = centerDistance <= edgeDistance || centerDistance < geometry.radius * 0.32;
    return {
      index: hit.index,
      dir: normalizedDir,
      offset: copyOffsetRecord(hit.offset),
      point,
      graphVertex
    };
  }

  function setDrawPreviewHit(hit, redraw = true) {
    if (state.inputMode !== 'draw' || !isDrawGestureAction()) return false;
    const next = hit
      ? {
        index: hit.index,
        dir: hit.dir,
        offset: { x: hit.offset.x, y: hit.offset.y },
        point: hit.point ? { x: hit.point.x, y: hit.point.y } : null,
        graphAnchor: hit.graphAnchor || null,
        graphVertex: !!hit.graphVertex
      }
      : null;
    if (sameDrawPreviewHit(state.drawPreviewHit, next)) return false;
    state.drawPreviewHit = next;
    if (redraw) draw(analyze());
    return true;
  }

  function clearDrawPreviewHit(redraw = true) {
    if (!state.drawPreviewHit) return false;
    state.drawPreviewHit = null;
    if (redraw) draw(analyze());
    return true;
  }

  function sameDrawPreviewHit(left, right) {
    if (!left || !right) return left === right;
    return left.index === right.index
      && left.dir === right.dir
      && left.graphAnchor === right.graphAnchor
      && left.graphVertex === right.graphVertex
      && Math.abs(left.offset.x - right.offset.x) < 0.001
      && Math.abs(left.offset.y - right.offset.y) < 0.001
      && sameOptionalPoint(left.point, right.point);
  }

  function sameOptionalPoint(left, right) {
    if (!left || !right) return left === right;
    return Math.abs(left.x - right.x) < 0.001
      && Math.abs(left.y - right.y) < 0.001;
  }

  function edgeHitAtBoardPoint(point, minDistanceRatio = 0.42) {
    const hit = tileHitAtBoardPoint(point, 1.02);
    if (!hit) return null;
    const dx = hit.local.x - hit.cell.x;
    const dy = hit.local.y - hit.cell.y;
    if (Math.hypot(dx, dy) < geometry.radius * minDistanceRatio) return null;
    const dir = nearestDirectionFromVector(dx, dy);
    if (dir < 0) return null;
    return {
      index: hit.index,
      dir,
      offset: hit.offset
    };
  }

  function sharedEdgeHitAtBoardPoint(point) {
    const offsets = state.wrapped ? getBoardCopyOffsets() : [{ x: 0, y: 0 }];
    const lattice = getLattice();
    let best = null;
    const maxDistance = Math.max(6, geometry.radius * 0.18);
    for (const offset of offsets) {
      const local = {
        x: point.x - offset.x,
        y: point.y - offset.y
      };
      for (let index = 0; index < geometry.cells.length; index += 1) {
        if (!tileExists(index)) continue;
        const cell = geometry.cells[index];
        if (!cell) continue;
        if (Math.abs(local.x - cell.x) > geometry.radius * 1.18 || Math.abs(local.y - cell.y) > geometry.radius * 1.18) continue;
        for (let dir = 0; dir < lattice.sides; dir += 1) {
          const next = neighbor(cell.row, cell.col, dir, state.rows, state.cols, lattice, state.wrapped);
          if (!next) continue;
          const nextIndex = indexOf(next.row, next.col, state.cols);
          if (index > nextIndex || !tileExists(nextIndex)) continue;
          const segment = edgeSegmentPoints(cell.x, cell.y, dir, geometry.radius * 0.96);
          const projection = projectPointToSegment(local, segment.start, segment.end);
          if (projection.distance > maxDistance) continue;
          if (!best || projection.distance < best.distance) {
            best = {
              index,
              dir,
              nextIndex,
              offset,
              distance: projection.distance,
              point: projection.point
            };
          }
        }
      }
    }
    return best;
  }

  function boundaryEdgeHitAtBoardPoint(point) {
    const offsets = state.wrapped ? getBoardCopyOffsets() : [{ x: 0, y: 0 }];
    const lattice = getLattice();
    let best = null;
    const maxDistance = Math.max(6, geometry.radius * 0.18);
    for (const offset of offsets) {
      const local = {
        x: point.x - offset.x,
        y: point.y - offset.y
      };
      for (let index = 0; index < geometry.cells.length; index += 1) {
        if (!tileExists(index)) continue;
        const cell = geometry.cells[index];
        if (!cell) continue;
        if (Math.abs(local.x - cell.x) > geometry.radius * 1.25 || Math.abs(local.y - cell.y) > geometry.radius * 1.25) continue;
        for (let dir = 0; dir < lattice.sides; dir += 1) {
          if (!isBackgroundBoundaryEdge(index, dir)) continue;
          const segment = edgeSegmentPoints(cell.x, cell.y, dir, geometry.radius * 0.96);
          const projection = projectPointToSegment(local, segment.start, segment.end);
          if (projection.distance > maxDistance) continue;
          if (!best || projection.distance < best.distance) {
            best = {
              index,
              dir,
              offset,
              distance: projection.distance,
              point: projection.point
            };
          }
        }
      }
    }
    return best;
  }

  function backgroundCuspHitAtBoardPoint(point) {
    const vertices = computeDisplayedBackgroundCuspVertices();
    const displayLayout = backgroundCuspDisplayLayout(vertices);
    const maxDistance = Math.max(7, geometry.radius * 0.2);
    let best = null;
    vertices.forEach((vertex) => {
      (displayLayout.get(vertex.id) || []).forEach((entry) => {
        const displayPoint = entry.markerPoint || entry.point;
        if (!displayPoint) return;
        const distance = Math.hypot(point.x - displayPoint.x, point.y - displayPoint.y);
        if (distance > maxDistance) return;
        if (!best || distance < best.distance) {
          best = {
            id: vertex.id,
            label: vertex.label,
            distance
          };
        }
      });
    });
    return best;
  }

  function drawExitDirection(clientX, clientY, tileState) {
    return drawExitDirectionFromPoint(clientPointToBoardPoint(clientX, clientY), tileState);
  }

  function drawBacktrackDirection(clientX, clientY, tileState) {
    return drawExitDirectionFromPoint(
      clientPointToBoardPoint(clientX, clientY),
      tileState,
      DRAW_BACKTRACK_EDGE_RATIO
    );
  }

  function drawExitDirectionFromPoint(point, tileState, edgeRatio = DRAW_EXIT_EDGE_RATIO) {
    const cell = geometry.cells[tileState.index];
    if (!cell) return null;
    const local = {
      x: point.x - tileState.offset.x,
      y: point.y - tileState.offset.y
    };
    const dx = local.x - cell.x;
    const dy = local.y - cell.y;
    const dir = nearestDirectionFromVector(dx, dy);
    if (dir < 0) return null;

    const lattice = getLattice();
    const projection = (dx * Math.cos(lattice.angles[dir])) + (dy * Math.sin(lattice.angles[dir]));
    if (projection < edgeConnectionDistance(geometry.radius) * edgeRatio) return null;
    return dir;
  }

  function nextDrawEntry(tileState, exitDir) {
    const lattice = getLattice();
    const cell = geometry.cells[tileState.index];
    if (!cell) return null;
    const next = connectedNeighbor(cell.row, cell.col, exitDir, lattice);
    if (!next) return null;
    const index = indexOf(next.row, next.col, state.cols);
    return {
      index,
      dir: lattice.opposite[exitDir],
      offset: drawContinuationOffset(tileState, exitDir, index)
    };
  }

  function drawContinuationOffset(tileState, exitDir, nextIndex) {
    const cell = geometry.cells[tileState.index];
    const nextCell = geometry.cells[nextIndex];
    if (!cell || !nextCell) return { x: 0, y: 0 };
    const angle = getLattice().angles[exitDir];
    const distance = 2 * edgeConnectionDistance(geometry.radius);
    const expectedNextCenter = {
      x: cell.x + tileState.offset.x + (Math.cos(angle) * distance),
      y: cell.y + tileState.offset.y + (Math.sin(angle) * distance)
    };
    return snapDrawOffset({
      x: expectedNextCenter.x - nextCell.x,
      y: expectedNextCenter.y - nextCell.y
    });
  }

  function snapDrawOffset(offset) {
    if (!state.wrapped || !geometry) {
      return {
        x: Math.abs(offset.x) < 0.001 ? 0 : offset.x,
        y: Math.abs(offset.y) < 0.001 ? 0 : offset.y
      };
    }
    const a = geometry.periodA;
    const b = geometry.periodB;
    const det = (a.x * b.y) - (a.y * b.x);
    if (Math.abs(det) < 0.0001) return offset;
    const u = ((offset.x * b.y) - (offset.y * b.x)) / det;
    const v = ((a.x * offset.y) - (a.y * offset.x)) / det;
    const snapped = copyOffset(Math.round(u), Math.round(v));
    if (Math.hypot(offset.x - snapped.x, offset.y - snapped.y) < 0.75) return snapped;
    return offset;
  }

  function tileHitAtBoardPoint(point, radiusScale = 0.96) {
    const offsets = state.wrapped ? getBoardCopyOffsets() : [{ x: 0, y: 0 }];
    for (const offset of offsets) {
      const local = {
        x: point.x - offset.x,
        y: point.y - offset.y
      };
      for (let index = 0; index < geometry.cells.length; index += 1) {
        if (!tileExists(index)) continue;
        const cell = geometry.cells[index];
        if (!cell) continue;
        const radius = geometry.radius * radiusScale;
        if (Math.abs(local.x - cell.x) > radius || Math.abs(local.y - cell.y) > radius) continue;
        if (pointInPolygon(local, tilePoints(cell.x, cell.y, radius))) {
          return { index, cell, offset, local };
        }
      }
    }
    return null;
  }

  function nearestDirectionFromVector(dx, dy) {
    if (Math.hypot(dx, dy) < 0.0001) return -1;
    const lattice = getLattice();
    const angle = Math.atan2(dy, dx);
    return lattice.angles.reduce((best, dirAngle, dir) => {
      const delta = Math.abs(Math.atan2(Math.sin(angle - dirAngle), Math.cos(angle - dirAngle)));
      return delta < best.delta ? { dir, delta } : best;
    }, { dir: -1, delta: Infinity }).dir;
  }

  function clientPointToBoardPoint(clientX, clientY) {
    const point = clientPointToLogical(clientX, clientY);
    return state.wrapped ? screenPointToWorld(point) : point;
  }

  function screenPointToWorld(point) {
    const center = { x: geometry.width / 2, y: geometry.height / 2 };
    return {
      x: center.x + ((point.x - center.x - state.viewX) / state.viewScale),
      y: center.y + ((point.y - center.y - state.viewY) / state.viewScale)
    };
  }

  function hasMatchingConnection(index, dir) {
    const lattice = getLattice();
    const next = connectedSurfaceNeighbor(index, dir, lattice);
    if (!next) return false;
    return !!(tileToMask(state.tiles[next.index]) & (1 << next.dir));
  }

  function connectedNeighbor(row, col, dir, lattice = getLattice()) {
    const index = indexOf(row, col, state.cols);
    if (!tileExists(index)) return null;
    const next = neighbor(row, col, dir, state.rows, state.cols, lattice, state.wrapped);
    if (!next) return null;
    const nextIndex = indexOf(next.row, next.col, state.cols);
    if (hasCutEdgeBetween(index, nextIndex)) return null;
    return tileExists(nextIndex) ? next : null;
  }

  function connectedSurfaceNeighbor(index, dir, lattice = getLattice()) {
    if (!tileExists(index)) return null;
    const row = Math.floor(index / state.cols);
    const col = index % state.cols;
    const direct = connectedNeighbor(row, col, dir, lattice);
    if (direct) {
      const nextIndex = indexOf(direct.row, direct.col, state.cols);
      return {
        index: nextIndex,
        row: direct.row,
        col: direct.col,
        dir: lattice.opposite[dir]
      };
    }
    const partner = gluedBoundaryPartner(index, dir);
    if (!partner || !tileExists(partner.index)) return null;
    return {
      index: partner.index,
      row: Math.floor(partner.index / state.cols),
      col: partner.index % state.cols,
      dir: partner.dir
    };
  }

  function refreshExport(options = {}) {
    if (!refs.exportOut) return;
    if (!options.manual) return;
    syncExportControls();
    refs.exportOut.value = buildExportText();
  }

  function buildExportText() {
    const type = normalizeExportType(refs.exportType && refs.exportType.value);
    const format = normalizeExportFormat(refs.exportFormat && refs.exportFormat.value);
    if (type === EXPORT_TYPES.BACKGROUND) {
      const payload = format === EXPORT_FORMATS.VERBOSE
        ? { ...backgroundSpaceForExport(analyze()), rows: state.rows, cols: state.cols, lattice: state.lattice,
            removedTiles: removedTilesForExport(), cutEdges: cutEdgesForExport(), gluedEdges: gluedEdgesForExport(), inputHoles: inputHolesForExport() }
        : buildCompactBackgroundExport();
      return JSON.stringify(payload, null, 2);
    }
    return JSON.stringify(buildFullExport(), null, 2);
  }

  function importExportText() {
    if (!refs.exportOut) return;
    const text = String(refs.exportOut.value || '').trim();
    if (!text) {
      setExportImportStatus('no chart data', true);
      return;
    }

    try {
      applyImportedMosaic(normalizeExportImportPayload(JSON.parse(text)));
      setExportImportStatus('chart imported', false);
    } catch (error) {
      setExportImportStatus(error && error.message ? error.message : 'could not import chart', true);
    }
  }

  function setExportImportStatus(message, isError) {
    if (!refs.statusLine) return;
    refs.statusLine.textContent = message;
    refs.statusLine.classList.toggle('mosaic-status-bad', !!isError);
    if (!isError) refs.statusLine.classList.remove('mosaic-status-good');
  }

  function normalizeExportImportPayload(payload) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('chart data must be an object');
    }
    const normalized = { ...payload };
    if (payload.backgroundSpace && !normalized.backgroundSpace) normalized.backgroundSpace = payload.backgroundSpace;
    const size = parseExportImportSize(normalized.size || payload.size);
    if (size) {
      if (!Number.isFinite(Number(normalized.rows))) normalized.rows = size.rows;
      if (!Number.isFinite(Number(normalized.cols))) normalized.cols = size.cols;
    }
    if (!normalized.lattice && payload.lattice) normalized.lattice = payload.lattice;
    const rows = clampInt(normalized.rows, MIN_BOARD, MAX_BOARD, state.rows);
    const cols = clampInt(normalized.cols, MIN_BOARD, MAX_BOARD, state.cols);

    if (Array.isArray(normalized.removed) && !Array.isArray(normalized.removedTiles)) {
      normalized.removedTiles = normalized.removed;
    } else if (typeof normalized.removed === 'string' && !Array.isArray(normalized.removedTiles)) {
      normalized.removedTiles = parseCompactTileRefs(normalized.removed, rows, cols);
    }
    if (Array.isArray(normalized.holes) && !Array.isArray(normalized.inputHoles)) {
      normalized.inputHoles = normalized.holes;
    } else if (typeof normalized.holes === 'string' && !Array.isArray(normalized.inputHoles)) {
      const holes = parseCompactTileRefs(normalized.holes, rows, cols, { top: true });
      normalized.inputHoles = holes;
    }
    if (Array.isArray(normalized.cuts) && !Array.isArray(normalized.cutEdges)) {
      normalized.cutEdges = normalized.cuts;
    } else if (typeof normalized.cuts === 'string' && !Array.isArray(normalized.cutEdges)) {
      normalized.cutEdges = parseCompactCutEdges(normalized.cuts, rows, cols);
    }
    if (Array.isArray(normalized.glue) && !Array.isArray(normalized.gluedEdges)) {
      normalized.gluedEdges = normalized.glue;
    } else if (typeof normalized.glue === 'string' && !Array.isArray(normalized.gluedEdges)) {
      normalized.gluedEdges = parseCompactGlueEdges(normalized.glue, normalized.lattice || state.lattice, rows, cols);
    }
    if (!normalized.boundary && !normalized.boundaryMode && exportImportPayloadLooksLikeBackground(normalized)) {
      normalized.boundary = 'glued';
    }
    if (!normalized.inputMode && !Array.isArray(normalized.tiles)) normalized.inputMode = 'background';
    return normalized;
  }

  function parseExportImportSize(value) {
    if (Array.isArray(value) && value.length >= 2) {
      const rows = Number(value[0]);
      const cols = Number(value[1]);
      return Number.isFinite(rows) && Number.isFinite(cols) ? { rows, cols } : null;
    }
    if (value && typeof value === 'object') {
      const rows = Number(value.rows);
      const cols = Number(value.cols);
      return Number.isFinite(rows) && Number.isFinite(cols) ? { rows, cols } : null;
    }
    const text = String(value || '').trim();
    const pair = text.match(/^(\d+)\s*(?:x|\*|by)\s*(\d+)$/i);
    if (pair) return { rows: Number(pair[1]), cols: Number(pair[2]) };
    const square = text.match(/^(\d+)$/);
    return square ? { rows: Number(square[1]), cols: Number(square[1]) } : null;
  }

  function parseCompactCutEdges(value, rows, cols) {
    const entries = [];
    String(value || '').split(/[;\n]+/).map((entry) => entry.trim()).filter(Boolean).forEach((entry) => {
      const parts = entry.split('=');
      if (parts.length !== 2) return;
      const left = parseCompactTileRefs(parts[0], rows, cols)[0];
      const right = parseCompactTileRefs(parts[1], rows, cols)[0];
      if (left && right) entries.push({ left, right });
    });
    return entries;
  }

  function parseCompactGlueEdges(value, latticeName, rows, cols) {
    const entries = [];
    String(value || '').split(/[;\n]+/).map((entry) => entry.trim()).filter(Boolean).forEach((entry) => {
      const settings = parseCompactGlueSettings(entry);
      const parts = settings.text.split('=');
      if (parts.length !== 2) return;
      const firstEdges = parseCompactBoundaryEdgeRefs(parts[0], latticeName, rows, cols);
      const secondEdges = parseCompactBoundaryEdgeRefs(parts[1], latticeName, rows, cols);
      const count = Math.max(firstEdges.length, secondEdges.length);
      if (!count) return;
      for (let index = 0; index < count; index += 1) {
        const first = firstEdges[firstEdges.length === 1 ? 0 : index];
        const second = secondEdges[secondEdges.length === 1 ? 0 : index];
        if (!first || !second) continue;
        entries.push({
          group: settings.group,
          reversed: settings.reversed,
          firstArrowReversed: settings.firstArrowReversed,
          secondArrowReversed: settings.secondArrowReversed,
          first,
          second
        });
      }
    });
    return entries;
  }

  function parseCompactGlueSettings(entry) {
    const defaults = {
      text: String(entry || '').trim(),
      group: null,
      reversed: false,
      firstArrowReversed: false,
      secondArrowReversed: true
    };
    const match = defaults.text.match(/^g(-?\d+)(?:~([01]{0,2})?)?:\s*/i);
    if (!match) return defaults;
    const reversed = match[0].includes('~');
    const flags = match[1] != null && reversed ? (match[2] || '') : '';
    return {
      text: defaults.text.slice(match[0].length).trim(),
      group: normalizeGlueGroup(match[1]),
      reversed,
      firstArrowReversed: reversed ? (flags ? flags.charAt(0) === '1' : true) : false,
      secondArrowReversed: reversed ? (flags.length > 1 ? flags.charAt(1) === '1' : true) : true
    };
  }

  function parseCompactBoundaryEdgeRefs(value, latticeName, rows, cols) {
    const parts = String(value || '').split(',').map((part) => part.trim()).filter(Boolean);
    if (parts.length < 3) return [];
    const rowValues = parseCompactNumberRange(parts[0]).filter((row) => row >= 1 && row <= rows);
    const colValues = parseCompactNumberRange(parts[1]).filter((col) => col >= 1 && col <= cols);
    const dir = parts.slice(2).join(',').trim();
    if (!rowValues.length || !colValues.length || !dir) return [];
    const pairs = [];
    if (rowValues.length === colValues.length) {
      rowValues.forEach((row, index) => pairs.push({ row, col: colValues[index], dir }));
    } else if (rowValues.length === 1) {
      colValues.forEach((col) => pairs.push({ row: rowValues[0], col, dir }));
    } else if (colValues.length === 1) {
      rowValues.forEach((row) => pairs.push({ row, col: colValues[0], dir }));
    }
    return pairs.filter((edge) => compactBoundaryDirIsKnown(edge.dir, latticeName));
  }

  function compactBoundaryDirIsKnown(dir, latticeName) {
    const lattice = LATTICES[latticeName] || getLattice();
    const normalized = String(dir || '').trim().toUpperCase();
    return lattice.dirNames.some((name) => name.toUpperCase() === normalized) || /^-?\d+$/.test(normalized);
  }

  function exportImportPayloadLooksLikeBackground(payload) {
    if (!payload || typeof payload !== 'object') return false;
    return ['removedTiles', 'backgroundRemovedTiles', 'removed', 'cutEdges', 'backgroundCutEdges', 'cuts', 'gluedEdges', 'backgroundGluedEdges', 'glue', 'inputHoles', 'holes']
      .some((key) => Object.prototype.hasOwnProperty.call(payload, key));
  }

  function buildFullExport() {
    const report = analyze();
    const lattice = getLattice();
    const backgroundBilliard = backgroundBilliardForExport();
    const seifertSurface = canShowSeifertSurface() ? seifertSurfaceForExport(analyzeSeifertSurface()) : null;
    const inputHoles = inputHolesForExport();
    const payload = {
      name: 'Mosaic Calculator',
      lattice: state.lattice,
      diagramType: state.diagramType,
      boundary: state.boundaryMode,
      wrappedViewMode: state.wrappedViewMode,
      inputMode: state.inputMode,
      backgroundAction: state.backgroundAction,
      backgroundMultiEdges: !!state.backgroundMultiEdges,
      backgroundCuspMarkerScale: normalizeBackgroundCuspMarkerScale(state.backgroundCuspMarkerScale),
      backgroundBilliardSpeed: normalizeBackgroundBilliardSpeed(state.backgroundBilliardSpeed),
      backgroundBilliardTrailLength: normalizeBackgroundBilliardTrailLength(state.backgroundBilliardTrailLength),
      backgroundBilliardArrowLength: normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength),
      backgroundBilliardHitMarkers: normalizeBackgroundBilliardHitMarkers(state.backgroundBilliardHitMarkers),
      backgroundMetric: normalizeBackgroundMetric(state.backgroundMetric),
      backgroundBilliard: backgroundBilliard || undefined,
      clickMode: state.editMode,
      drawAction: state.drawAction,
      knotCodeKind: state.knotCodeKind,
      halfEdgeLabelStyle: state.halfEdgeLabelStyle,
      halfEdgeDecorations: { ...state.halfEdgeDecorations },
      clearVertexDecorations: !!state.clearVertexDecorations,
      clearHalfEdgeDecorations: !!state.clearHalfEdgeDecorations,
      display: {
        showOpenEnds: state.showErrors,
        showCoords: state.showCoords,
        glueFlaps: !!state.showGlueFlaps,
        glueFlapTargetOnHover: state.glueFlapTargetOnHover !== false,
        colorComponents: state.colorComponents,
        pick: state.displayPick,
        cusps: state.showCusps,
        showSeifertSurface: !!state.showSeifertSurface,
        showSeifertBackground: !!state.showSeifertBackground,
        colorSeifertBoundaries: !!state.colorSeifertBoundaries,
        seifertBandWidth: normalizeSeifertBandWidth(state.seifertBandWidth),
        seifertSurfaceColor: normalizeSeifertSurfaceColor(state.seifertSurfaceColor),
        drawAction: state.drawAction,
        knotCodeKind: state.knotCodeKind,
        halfEdgeLabelStyle: state.halfEdgeLabelStyle
      },
      view: {
        scale: Number(state.viewScale.toFixed(4)),
        x: Number(state.viewX.toFixed(2)),
        y: Number(state.viewY.toFixed(2))
      },
      rows: state.rows,
      cols: state.cols,
      edits: state.edits,
      filledTiles: report.active,
      backgroundSpace: backgroundSpaceForExport(report),
      removedTiles: removedTilesForExport(),
      inputHoles,
      cutEdges: cutEdgesForExport(),
      gluedEdges: gluedEdgesForExport(),
      tiles: state.tiles.map((tile, index) => {
        const mask = tileToMask(tile);
        return {
          row: Math.floor(index / state.cols) + 1,
          col: (index % state.cols) + 1,
          tile: cloneTile(tile),
          mask,
          edges: maskToDirs(mask).map((dir) => lattice.dirNames[dir]),
          arcs: normalizeTile(tile).map((pair) => pair.slice(0, 2).map((dir) => lattice.dirNames[dir])),
          vertexEdges: normalizeVertexTile(tile).map((dir) => lattice.dirNames[dir]),
          decoration: isDualGraph() && isVertexTileValue(tile) ? vertexDecorationValue(index) : 0
        };
      }),
      dualGraph: isDualGraph() ? buildDualGraphExport(report, lattice) : null,
      seifertSurface
    };
    if (!inputHoles.length) delete payload.inputHoles;
    return payload;
  }

  function seifertSurfaceForExport(analysis) {
    if (!analysis) return null;
    return {
      status: analysis.status,
      disks: analysis.disks,
      bands: analysis.bands,
      gluedMouths: analysis.gluedMouths,
      openEnds: analysis.openEnds,
      components: analysis.components,
      connected: analysis.connected,
      boundaryComponents: analysis.boundaryComponents,
      orientable: analysis.orientable,
      genus: analysis.genus,
      componentGenus: analysis.componentGenus,
      eulerCharacteristic: analysis.eulerCharacteristic
    };
  }

  function removedTilesForExport() {
    return Array.from(cloneRemovedTileSet()).sort((left, right) => left - right).map((index) => ({
      row: Math.floor(index / state.cols) + 1,
      col: (index % state.cols) + 1,
      index
    }));
  }

  function inputHolesForExport() {
    pruneInputHoles();
    return Array.from(cloneInputHoleSet()).sort((left, right) => left - right).map((index) => ({
      row: Math.floor(index / state.cols) + 1,
      col: (index % state.cols) + 1,
      index
    }));
  }

  function currentBackgroundSurface() {
    const background = backgroundSpaceForExport(analyze());
    return background && background.surfaceType ? background.surfaceType : `${state.lattice} background`;
  }

  function compactTileListForExport(tiles, rows, cols, options = {}) {
    if (!Array.isArray(tiles) || !tiles.length) return '';
    const normalized = tiles
      .map((tile) => ({ row: Number(tile.row), col: Number(tile.col) }))
      .filter((tile) => Number.isInteger(tile.row) && Number.isInteger(tile.col))
      .sort((left, right) => indexOf(left.row - 1, left.col - 1, cols) - indexOf(right.row - 1, right.col - 1, cols));
    if (!normalized.length) return '';
    if (options.top && normalized.length === cols && normalized.every((tile, index) => tile.row === 1 && tile.col === index + 1)) {
      return 'top';
    }
    if (options.rect) {
      const rowsUsed = normalized.map((tile) => tile.row);
      const colsUsed = normalized.map((tile) => tile.col);
      const minRow = Math.min(...rowsUsed);
      const maxRow = Math.max(...rowsUsed);
      const minCol = Math.min(...colsUsed);
      const maxCol = Math.max(...colsUsed);
      const expected = (maxRow - minRow + 1) * (maxCol - minCol + 1);
      const keys = new Set(normalized.map((tile) => `${tile.row},${tile.col}`));
      if (
        expected === normalized.length
        && minRow >= 1
        && maxRow <= rows
        && minCol >= 1
        && maxCol <= cols
      ) {
        let full = true;
        for (let row = minRow; row <= maxRow && full; row += 1) {
          for (let col = minCol; col <= maxCol; col += 1) {
            if (!keys.has(`${row},${col}`)) {
              full = false;
              break;
            }
          }
        }
        if (full && expected > 1) return `rect(${formatCompactNumberRange(minRow, maxRow)},${formatCompactNumberRange(minCol, maxCol)})`;
      }
    }
    return normalized.map((tile) => `${tile.row},${tile.col}`).join('; ');
  }

  function compactCutListForExport(cutEdges) {
    if (!Array.isArray(cutEdges) || !cutEdges.length) return '';
    return cutEdges
      .map((edge) => `${edge.left.row},${edge.left.col}=${edge.right.row},${edge.right.col}`)
      .join('; ');
  }

  function compactGlueListForExport(gluedEdges, latticeName) {
    if (!Array.isArray(gluedEdges) || !gluedEdges.length) return '';
    const groups = new Map();
    gluedEdges.forEach((pair, pairIndex) => {
      const group = Number.isInteger(Number(pair.group)) ? Number(pair.group) : pairIndex;
      const reversed = !!pair.reversed;
      const firstArrow = Object.prototype.hasOwnProperty.call(pair, 'firstArrowReversed') ? !!pair.firstArrowReversed : reversed;
      const secondArrow = Object.prototype.hasOwnProperty.call(pair, 'secondArrowReversed') ? !!pair.secondArrowReversed : true;
      const key = `${group}|${reversed ? 1 : 0}|${firstArrow ? 1 : 0}|${secondArrow ? 1 : 0}`;
      if (!groups.has(key)) groups.set(key, { group, reversed, firstArrow, secondArrow, pairs: [] });
      groups.get(key).pairs.push(pair);
    });
    const entries = [];
    groups.forEach((entry) => {
      const prefix = compactGluePrefix(entry.group, entry.reversed, entry.firstArrow, entry.secondArrow);
      const first = compactBoundaryEdgesForExport(entry.pairs.map((pair) => pair.first), latticeName);
      const second = compactBoundaryEdgesForExport(entry.pairs.map((pair) => pair.second), latticeName);
      if (first && second) {
        entries.push(`${prefix}${first}=${second}`);
        return;
      }
      entry.pairs.forEach((pair) => {
        entries.push(`${prefix}${compactBoundaryEdgeForExport(pair.first, latticeName)}=${compactBoundaryEdgeForExport(pair.second, latticeName)}`);
      });
    });
    return entries.join('; ');
  }

  function compactGluePrefix(group, reversed, firstArrow, secondArrow) {
    if (!reversed) return `g${group}:`;
    if (firstArrow && secondArrow) return `g${group}~:`;
    return `g${group}~${firstArrow ? 1 : 0}${secondArrow ? 1 : 0}:`;
  }

  function compactBoundaryEdgesForExport(edges, latticeName) {
    if (!Array.isArray(edges) || !edges.length) return '';
    if (edges.length === 1) return compactBoundaryEdgeForExport(edges[0], latticeName);
    const dir = Number(edges[0].dir);
    if (!edges.every((edge) => Number(edge.dir) === dir)) return '';
    const rows = edges.map((edge) => Number(edge.row));
    const cols = edges.map((edge) => Number(edge.col));
    const rowCompact = compactCoordinateSequence(rows);
    const colCompact = compactCoordinateSequence(cols);
    if (!rowCompact || !colCompact) return '';
    const dirName = boundaryDirName(dir, latticeName);
    return `${rowCompact},${colCompact},${dirName}`;
  }

  function compactBoundaryEdgeForExport(edge, latticeName) {
    return `${edge.row},${edge.col},${boundaryDirName(edge.dir, latticeName)}`;
  }

  function compactCoordinateSequence(values) {
    if (!values.length) return '';
    if (values.length === 1 || values.every((value) => value === values[0])) return String(values[0]);
    const step = values[1] - values[0];
    if (Math.abs(step) !== 1) return '';
    for (let index = 2; index < values.length; index += 1) {
      if (values[index] - values[index - 1] !== step) return '';
    }
    return `${values[0]}..${values[values.length - 1]}`;
  }

  function formatCompactNumberRange(start, end) {
    return start === end ? String(start) : `${start}..${end}`;
  }

  function boundaryDirName(dir, latticeName) {
    const lattice = LATTICES[latticeName] || getLattice();
    return lattice.dirNames[modulo(Number(dir), lattice.sides)];
  }

  function backgroundSpaceForExport(report) {
    return {
      ...(report.background || analyzeBackgroundSpace()),
      action: state.backgroundAction,
      multiEdges: !!state.backgroundMultiEdges,
      chainLength: normalizeBackgroundChainLength(state.backgroundChainLength),
      chainReversed: !!state.backgroundChainReversed,
      cuspMarkerScale: normalizeBackgroundCuspMarkerScale(state.backgroundCuspMarkerScale),
      billiardSpeed: normalizeBackgroundBilliardSpeed(state.backgroundBilliardSpeed),
      billiardTrailLength: normalizeBackgroundBilliardTrailLength(state.backgroundBilliardTrailLength),
      billiardArrowLength: normalizeBackgroundBilliardArrowLength(state.backgroundBilliardArrowLength),
      billiardHitMarkers: normalizeBackgroundBilliardHitMarkers(state.backgroundBilliardHitMarkers),
      metric: normalizeBackgroundMetric(state.backgroundMetric)
    };
  }

  function backgroundBilliardForExport() {
    const billiard = backgroundBilliardState();
    const launch = billiard.launch || backgroundBilliardLaunchFromPosition(billiard.tileIndex, billiard.position, billiard.direction);
    if (!launch || launch.tileIndex < 0 || !tileExists(launch.tileIndex)) return null;
    const cell = geometry && geometry.cells ? geometry.cells[launch.tileIndex] : null;
    if (!cell || !Number.isFinite(geometry.radius) || geometry.radius <= 0) return null;
    const direction = launch.direction && Number.isFinite(launch.direction.x) && Number.isFinite(launch.direction.y)
      ? normalizeVector(launch.direction.x, launch.direction.y, 1, 0)
      : null;
    const angleRadians = direction ? Math.atan2(direction.y, direction.x) : null;
    return {
      tile: {
        row: Math.floor(launch.tileIndex / state.cols) + 1,
        col: (launch.tileIndex % state.cols) + 1,
        index: launch.tileIndex
      },
      local: {
        x: roundExportNumber(launch.local.x, 6),
        y: roundExportNumber(launch.local.y, 6)
      },
      angleRadians: angleRadians == null ? undefined : roundExportNumber(angleRadians, 6),
      angleDegrees: angleRadians == null ? undefined : roundExportNumber(angleRadians * 180 / Math.PI, 4)
    };
  }

  function cutEdgesForExport() {
    return Array.from(cloneCutEdgeSet()).sort().map((key) => {
      const parsed = parseCutEdgeKey(key);
      if (!parsed) return null;
      const leftRow = Math.floor(parsed.left / state.cols);
      const leftCol = parsed.left % state.cols;
      const rightRow = Math.floor(parsed.right / state.cols);
      const rightCol = parsed.right % state.cols;
      return {
        left: {
          row: leftRow + 1,
          col: leftCol + 1,
          index: parsed.left
        },
        right: {
          row: rightRow + 1,
          col: rightCol + 1,
          index: parsed.right
        }
      };
    }).filter(Boolean);
  }

  function gluedEdgesForExport() {
    return cloneGluedEdges().map((pair, pairIndex) => ({
      id: pairIndex + 1,
      group: gluePairGroup(pair, pairIndex),
      color: gluedBoundaryColor(gluePairGroup(pair, pairIndex)),
      orientation: pair.reversed ? 'reversed' : 'opposite',
      reversed: !!pair.reversed,
      firstArrowReversed: gluePairFirstArrowReversed(pair),
      secondArrowReversed: gluePairSecondArrowReversed(pair),
      first: boundaryEdgeForExport(pair.first),
      second: boundaryEdgeForExport(pair.second)
    })).filter((pair) => pair.first && pair.second);
  }

  function boundaryEdgeForExport(edge) {
    const normalized = cloneBoundaryEdge(edge);
    if (!normalized) return null;
    const row = Math.floor(normalized.index / state.cols);
    const col = normalized.index % state.cols;
    const lattice = getLattice();
    return {
      row: row + 1,
      col: col + 1,
      index: normalized.index,
      dir: normalized.dir,
      edge: lattice.dirNames[normalized.dir]
    };
  }

  function copyExport() {
    refreshExport();
    const text = refs.exportOut.value;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text)
        .then(() => { refs.statusLine.textContent = 'export copied'; })
        .catch(fallbackCopyExport);
    } else {
      fallbackCopyExport();
    }
  }

  function exportDualGraphFromVisualization() {
    const report = analyze();
    const graphData = collectDualGraphData(report);
    refs.exportOut.value = formatConciseDualGraphPayload(buildDualGraphOnlyExport(report));
    if (refs.exportCard) {
      if (window.CalculatorCards) window.CalculatorCards.openCard(refs.exportCard);
      else refs.exportCard.classList.remove('collapsed');
    }
    if (refs.exportOut) {
      refs.exportOut.focus();
      refs.exportOut.select();
    }
    if (refs.statusLine) {
      refs.statusLine.textContent = graphData.isValid
        ? 'graph export ready'
        : (graphData.reason || 'graph export unavailable');
    }
  }

  function fallbackCopyExport() {
    refs.exportOut.focus();
    refs.exportOut.select();
    try {
      document.execCommand('copy');
      refs.statusLine.textContent = 'export copied';
    } catch (_) {
      refs.statusLine.textContent = 'copy unavailable';
    }
  }

  function syncAllInputs(rows, cols, latticeName, wrapped) {
    const boundaryMode = normalizeBoundaryMode(wrapped);
    refs.gridRows.value = rows;
    refs.gridCols.value = cols;
    refs.diagramType.value = state.diagramType;
    refs.inputMode.value = state.inputMode;
    refs.latticeSelect.value = latticeName;
    if (refs.boundaryMode) refs.boundaryMode.value = boundaryMode;
    if (refs.wrapBoard) refs.wrapBoard.checked = boundaryMode === 'wrapped';
    refs.editMode.value = state.editMode;
    refs.drawAction.value = state.drawAction;
    refs.knotCodeKind.value = state.knotCodeKind;
    if (refs.backgroundAction) refs.backgroundAction.value = state.backgroundAction;
    if (refs.halfEdgeLabelStyle) refs.halfEdgeLabelStyle.value = normalizeHalfEdgeLabelStyle(state.halfEdgeLabelStyle);
    if (refs.clearVertexDecorations) refs.clearVertexDecorations.checked = !!state.clearVertexDecorations;
    if (refs.clearHalfEdgeDecorations) refs.clearHalfEdgeDecorations.checked = !!state.clearHalfEdgeDecorations;
    refs.colorComponents.checked = state.colorComponents;
    refs.displayPick.checked = state.displayPick;
    if (refs.showGlueFlaps) refs.showGlueFlaps.checked = !!state.showGlueFlaps;
    if (refs.glueFlapTargetOnHover) refs.glueFlapTargetOnHover.checked = state.glueFlapTargetOnHover !== false;
    if (refs.showCusps) refs.showCusps.checked = state.showCusps;
    syncSeifertSurfaceControls();
    syncDualGraphInvariantVisibility();
    if (refs.showDualGraphCanvas) refs.showDualGraphCanvas.checked = state.showDualGraphCanvas;
    if (refs.showRiemannSurfaceCanvas) refs.showRiemannSurfaceCanvas.checked = state.showRiemannSurfaceCanvas;
    if (refs.showAlgebraicCurveCanvas) refs.showAlgebraicCurveCanvas.checked = state.showAlgebraicCurveCanvas;
    if (refs.dualGraphDegenerationInitialLayout) refs.dualGraphDegenerationInitialLayout.value = normalizeDualGraphDegenerationInitialLayout(state.dualGraphDegenerationInitialLayout);
    if (refs.dualGraphDegenerationForce) refs.dualGraphDegenerationForce.checked = !!state.dualGraphDegenerationForceEnabled;
    syncDualGraphDegenerationEmphasisControls();
    if (refs.showRiemannDebugCircles) refs.showRiemannDebugCircles.checked = state.showRiemannDebugCircles;
    if (refs.showRiemannBezierCurve) refs.showRiemannBezierCurve.checked = state.showRiemannBezierCurve;
    syncDualGraphCanvasVisibility();
    syncRiemannNodeControls();
    refs.wrappedViewMode.value = state.wrappedViewMode;
    syncImportPresetControls();
    syncExportControls();
    updateInputModePanels();
    updateDrawModeControls();
    syncBackgroundModeControls();
    updateInputModeLock();
    updateDisplayControls();
    updatePickControls();
    syncMainCanvasCursor();
  }

  function updateInputModePanels() {
    refs.inputPanels.forEach((panel) => {
      const modes = (panel.dataset.inputPanel || '').split(/\s+/);
      panel.hidden = !modes.includes(state.inputMode);
    });
  }

  function syncBackgroundModeControls() {
    const glueAction = isBackgroundGlueAction();
    const hasGlue = hasGluedBoundaryPairs();
    if (refs.backgroundReverseGlueOption) {
      refs.backgroundReverseGlueOption.hidden = !hasGlue;
      refs.backgroundReverseGlueOption.disabled = !hasGlue;
    }
    if (!hasGlue && state.backgroundAction === 'reverse-glue') state.backgroundAction = 'tile';
    if (refs.backgroundAction) refs.backgroundAction.value = state.backgroundAction;
    const chains = state.pendingGlueChains;
    const firstCount = chains && Array.isArray(chains.first) ? chains.first.length : 0;
    const secondCount = chains && Array.isArray(chains.second) ? chains.second.length : 0;
    const expectedCount = normalizeBackgroundChainLength(state.backgroundChainLength);
    const canUseChainButton = !!(
      glueAction
      && state.backgroundMultiEdges
      && chains
      && firstCount === expectedCount
      && (chains.phase === 'first' || secondCount === expectedCount)
    );
    if (refs.backgroundMultiEdges) refs.backgroundMultiEdges.checked = !!state.backgroundMultiEdges;
    if (refs.backgroundMultiEdgeRow) refs.backgroundMultiEdgeRow.hidden = !glueAction;
    if (refs.backgroundChainSettingsRow) refs.backgroundChainSettingsRow.hidden = !glueAction || !state.backgroundMultiEdges;
    if (refs.backgroundChainLength) {
      refs.backgroundChainLength.max = String(Math.max(1, state.rows * state.cols * getLattice().sides));
      const length = String(normalizeBackgroundChainLength(state.backgroundChainLength));
      if (window.CalculatorInputSettings) window.CalculatorInputSettings.syncEditableValue(refs.backgroundChainLength, length);
      else refs.backgroundChainLength.value = length;
    }
    if (refs.backgroundChainReversed) {
      refs.backgroundChainReversed.checked = activePendingGlueChainReversed();
    }
    if (refs.backgroundBeginSecondChain) {
      refs.backgroundBeginSecondChain.hidden = !glueAction || !state.backgroundMultiEdges;
      refs.backgroundBeginSecondChain.textContent = chains && chains.phase === 'second' ? 'Finish' : 'Begin second';
      refs.backgroundBeginSecondChain.disabled = !canUseChainButton;
    }
    if (refs.backgroundCuspMarkerRow) refs.backgroundCuspMarkerRow.hidden = !isGluedBoundaryMode();
    if (refs.backgroundCuspMarkerScale) {
      const scale = normalizeBackgroundCuspMarkerScale(state.backgroundCuspMarkerScale);
      refs.backgroundCuspMarkerScale.value = scale.toFixed(2);
      if (refs.backgroundCuspMarkerScaleValue) refs.backgroundCuspMarkerScaleValue.textContent = scale.toFixed(2);
    }
    syncBackgroundBilliardControls();
  }

  function syncExportControls(options = {}) {
    const type = normalizeExportType(refs.exportType && refs.exportType.value);
    const format = normalizeExportFormat(refs.exportFormat && refs.exportFormat.value);
    if (refs.exportType) refs.exportType.value = type;
    if (refs.exportFormat) refs.exportFormat.value = format;
    if (refs.exportFormatRow) refs.exportFormatRow.hidden = type === EXPORT_TYPES.ALL;
  }

  function normalizeExportType(type) {
    return Object.values(EXPORT_TYPES).includes(type) ? type : EXPORT_TYPES.ALL;
  }

  function normalizeExportFormat(format) {
    return Object.values(EXPORT_FORMATS).includes(format) ? format : EXPORT_FORMATS.DSL;
  }

  function syncRiemannNodeControls() {
    if (refs.riemannNodeRadiusInputs) {
      refs.riemannNodeRadiusInputs.forEach((input) => {
        const index = Number(input.dataset.riemannNodeRadius);
        if (Number.isInteger(index) && index >= 0 && index < DEFAULT_RIEMANN_NODE_RADII.length) {
          input.value = normalizeRiemannNodeRadiusInput(state.riemannNodeRadii[index], DEFAULT_RIEMANN_NODE_RADII[index]).toFixed(2);
        }
      });
    }
    if (refs.riemannNodeRadiusOutputs) {
      refs.riemannNodeRadiusOutputs.forEach((output) => {
        const index = Number(output.dataset.riemannNodeRadiusValue);
        if (Number.isInteger(index) && index >= 0 && index < DEFAULT_RIEMANN_NODE_RADII.length) {
          output.textContent = normalizeRiemannNodeRadiusInput(state.riemannNodeRadii[index], DEFAULT_RIEMANN_NODE_RADII[index]).toFixed(2);
        }
      });
    }
    if (refs.riemannNodePositionInputs) {
      refs.riemannNodePositionInputs.forEach((input) => {
        const index = Number(input.dataset.riemannNodePosition);
        if (Number.isInteger(index) && index > 0 && index < RIEMANN_LOOP_PASS_INDEX) {
          input.value = normalizeRiemannLoopNodePositionInput(state.riemannLoopNodePositions[index], DEFAULT_RIEMANN_LOOP_NODE_POSITIONS[index]).toFixed(2);
        }
      });
    }
    if (refs.riemannNodePositionOutputs) {
      refs.riemannNodePositionOutputs.forEach((output) => {
        const index = Number(output.dataset.riemannNodePositionValue);
        if (Number.isInteger(index) && index > 0 && index < RIEMANN_LOOP_PASS_INDEX) {
          output.textContent = normalizeRiemannLoopNodePositionInput(state.riemannLoopNodePositions[index], DEFAULT_RIEMANN_LOOP_NODE_POSITIONS[index]).toFixed(2);
        }
      });
    }
    if (refs.riemannLoopTangentScaleInputs) {
      refs.riemannLoopTangentScaleInputs.forEach((input) => {
        input.value = String(Math.round(normalizeRiemannLoopTangentScaleInput(state.riemannLoopTangentScale) * 100));
      });
    }
    if (refs.riemannLoopTangentScaleOutputs) {
      refs.riemannLoopTangentScaleOutputs.forEach((output) => {
        output.textContent = `${Math.round(normalizeRiemannLoopTangentScaleInput(state.riemannLoopTangentScale) * 100)}%`;
      });
    }
  }

  function updateDrawModeControls() {
    if (!refs.drawAction) return;
    if (refs.inputBackgroundOption) {
      refs.inputBackgroundOption.hidden = !isGluedBoundaryMode();
      refs.inputBackgroundOption.disabled = !isGluedBoundaryMode();
    }
    if (refs.diagramTypeRow) refs.diagramTypeRow.hidden = false;
    if (!isGluedBoundaryMode() && state.inputMode === 'background') {
      state.inputMode = 'draw';
      refs.inputMode.value = state.inputMode;
    }
    if (!isDualGraph() && state.inputMode === 'decoration') {
      state.inputMode = 'draw';
      refs.inputMode.value = state.inputMode;
    }
    if (refs.inputDecorationOption) {
      refs.inputDecorationOption.hidden = !isDualGraph();
      refs.inputDecorationOption.disabled = !isDualGraph();
    }
    if (!isDecorationMode() && state.decorationHoverHit) {
      state.decorationHoverHit = null;
      syncMainCanvasCursor();
    }
    updatePickControls();
    if (isDualGraph() !== !!refs.dualDrawOptions[0].parentNode) {
      if (isDualGraph()) refs.drawAction.prepend(...refs.dualDrawOptions);
      else refs.dualDrawOptions.forEach(option => option.remove());
    }
    state.drawAction = normalizeDrawAction(state.drawAction);
    refs.drawAction.value = state.drawAction;
    syncBackgroundModeControls();
  }

  function syncSeifertSurfaceControls() {
    const surfaceAvailable = canShowSeifertSurface();
    const width = normalizeSeifertBandWidth(state.seifertBandWidth);
    const color = normalizeSeifertSurfaceColor(state.seifertSurfaceColor);
    state.seifertBandWidth = width;
    state.seifertSurfaceColor = color;
    if (refs.showSeifertSurfaceRow) refs.showSeifertSurfaceRow.hidden = !surfaceAvailable;
    if (refs.showSeifertSurface) {
      refs.showSeifertSurface.disabled = !surfaceAvailable;
      refs.showSeifertSurface.textContent = state.showSeifertSurface ? 'Close surface' : 'Open surface';
      refs.showSeifertSurface.setAttribute('aria-pressed', state.showSeifertSurface ? 'true' : 'false');
    }
    const chartVisible = surfaceAvailable && !!state.showSeifertSurface;
    if (refs.seifertSurfaceCard) {
      refs.seifertSurfaceCard.hidden = !chartVisible;
      if (chartVisible) {
        if (window.CalculatorCards) window.CalculatorCards.openCard(refs.seifertSurfaceCard);
        else refs.seifertSurfaceCard.classList.remove('collapsed');
      }
    }
    if (refs.showSeifertBackgroundRow) refs.showSeifertBackgroundRow.hidden = !chartVisible;
    if (refs.showSeifertBackground) {
      refs.showSeifertBackground.disabled = !chartVisible;
      refs.showSeifertBackground.checked = !!state.showSeifertBackground;
    }
    if (refs.colorSeifertBoundariesRow) refs.colorSeifertBoundariesRow.hidden = !chartVisible;
    if (refs.colorSeifertBoundaries) {
      refs.colorSeifertBoundaries.disabled = !chartVisible;
      refs.colorSeifertBoundaries.checked = !!state.colorSeifertBoundaries;
    }
    if (refs.seifertSurfaceColorRow) refs.seifertSurfaceColorRow.hidden = !chartVisible;
    if (refs.seifertSurfaceColor) {
      refs.seifertSurfaceColor.disabled = !chartVisible;
      refs.seifertSurfaceColor.value = color;
    }
    if (refs.seifertBandWidthRow) refs.seifertBandWidthRow.hidden = !chartVisible;
    if (refs.seifertBandWidth) {
      refs.seifertBandWidth.disabled = !chartVisible;
      refs.seifertBandWidth.value = width.toFixed(2);
    }
    if (refs.seifertBandWidthValue) refs.seifertBandWidthValue.textContent = width.toFixed(2);
  }

  function updateDisplayControls() {
    syncSeifertSurfaceControls();
    const gluedBoundary = isGluedBoundaryMode();
    if (refs.glueFlapsRow) refs.glueFlapsRow.hidden = !gluedBoundary;
    if (refs.showGlueFlaps) {
      refs.showGlueFlaps.disabled = !gluedBoundary;
      refs.showGlueFlaps.checked = !!state.showGlueFlaps;
    }
    if (refs.glueFlapTargetOnHover) {
      refs.glueFlapTargetOnHover.disabled = !gluedBoundary || !state.showGlueFlaps;
      refs.glueFlapTargetOnHover.checked = state.glueFlapTargetOnHover !== false;
    }
    if (refs.wrappedViewRow) {
      refs.wrappedViewRow.hidden = !state.wrapped;
      refs.wrappedViewMode.disabled = !state.wrapped;
    }
    if (refs.showCuspsRow) refs.showCuspsRow.hidden = !isGluedBoundaryMode();
    if (refs.showCusps) refs.showCusps.disabled = !isGluedBoundaryMode();
    if (!isGluedBoundaryMode()) {
      state.backgroundHoverCusp = null;
      state.selectedBackgroundCusp = null;
    } else if (!shouldShowBackgroundCusps()) {
      state.backgroundHoverCusp = null;
      state.selectedBackgroundCusp = null;
    }
    if (refs.knotCard) refs.knotCard.hidden = isDualGraph();
    if (refs.dualGraphCard) refs.dualGraphCard.hidden = !isDualGraph();
    if (refs.dualGraphDegenerationsCard) refs.dualGraphDegenerationsCard.hidden = !isDualGraph();
    syncDualGraphDegenerationWidePlacement();
  }

  function generateTilePreferences(lattice) {
    return isDualGraph()
      ? generateDualGraphTilePreferences(lattice)
      : generateArcTilePreferences(lattice);
  }

  function generateArcTilePreferences(lattice) {
    const tilesByKey = new Map();
    const blankTile = [];

    for (let size = 2; size <= lattice.sides; size += 2) {
      combinations(Array.from({ length: lattice.sides }, (_, index) => index), size).forEach((edges) => {
        generateMatchings(edges).forEach((matching) => {
          const canonical = canonicalTile(matching, lattice.sides);
          const key = tileKey(canonical);
          if (!tilesByKey.has(key)) tilesByKey.set(key, canonical);
        });
      });
    }

    preferredTileRepresentatives(lattice).forEach((tile) => {
      const canonical = canonicalTile(tile, lattice.sides);
      tilesByKey.set(tileKey(canonical), tileFromPairs(tile));
    });

    return [blankTile].concat(Array.from(tilesByKey.values())
      .sort((left, right) => {
        if (left.length !== right.length) return left.length - right.length;
        return tileKey(left).localeCompare(tileKey(right));
      }))
      .map((tile) => ({
        id: tile.length ? `tile-${tileKey(tile).replaceAll(',', '-').replaceAll(';', '_')}` : 'tile-blank',
        label: tileLabel(tile, lattice),
        tile
      }));
  }

  function generateDualGraphTilePreferences(lattice) {
    const arcEntries = generateArcTilePreferences(lattice)
      .map((entry) => ({
        ...entry,
        id: entry.tile.length ? `arc-${entry.id}` : 'tile-blank',
        label: entry.tile.length ? `arc ${entry.label}` : entry.label
      }));
    const vertexEntries = generateVertexTilePreferences(lattice);
    return arcEntries.concat(vertexEntries);
  }

  function generateVertexTilePreferences(lattice) {
    const maxMask = 1 << lattice.sides;
    const tilesByKey = new Map();
    Array.from({ length: maxMask }, (_, mask) => mask).forEach((mask) => {
      const dirs = maskToDirs(mask);
      const canonical = canonicalDirs(dirs, lattice.sides);
      const key = dirsKey(canonical);
      if (!tilesByKey.has(key)) tilesByKey.set(key, canonical);
    });
    return Array.from(tilesByKey.values()).map((dirs) => {
      return {
        id: dirs.length ? `vertex-${dirsKey(dirs).replaceAll(',', '-')}` : 'vertex-free',
        label: vertexTileLabel(dirs, lattice),
        tile: vertexTileFromDirs(dirs)
      };
    }).sort((left, right) => {
      const leftCount = normalizeVertexTile(left.tile).length;
      const rightCount = normalizeVertexTile(right.tile).length;
      if (leftCount !== rightCount) return leftCount - rightCount;
      return left.id.localeCompare(right.id);
    });
  }

  function preferredTileRepresentatives(lattice) {
    if (lattice.shape !== 'hex') return [];
    return [
      [[0, 2], [3, 4]]
    ];
  }

  function canonicalTile(tile, sides) {
    let best = null;
    let bestKey = '';
    for (let shift = 0; shift < sides; shift += 1) {
      const candidate = tile.map((pair) => normalizePair([
        modulo(pair[0] + shift, sides),
        modulo(pair[1] + shift, sides)
      ])).sort(comparePairs);
      const key = tileKey(candidate);
      if (!best || key < bestKey) {
        best = candidate;
        bestKey = key;
      }
    }
    return best;
  }

  function canonicalDirs(dirs, sides) {
    let best = null;
    let bestKey = '';
    for (let shift = 0; shift < sides; shift += 1) {
      const candidate = normalizeDirs(dirs.map((dir) => modulo(dir + shift, sides)));
      const key = dirsKey(candidate);
      if (!best || key < bestKey) {
        best = candidate;
        bestKey = key;
      }
    }
    return best || [];
  }

  function tileKey(tile) {
    return tile.map((pair) => `${pair[0]},${pair[1]}`).join(';');
  }

  function dirsKey(dirs) {
    return dirs.join(',');
  }

  function tileLabel(tile, lattice) {
    if (!tile.length) return 'blank';
    return tile.map((pair) => `${lattice.dirNames[pair[0]]}-${lattice.dirNames[pair[1]]}`).join(' / ');
  }

  function vertexTileLabel(dirs, lattice) {
    if (!dirs.length) return 'isolated vertex';
    return `vertex ${dirs.map((dir) => lattice.dirNames[dir]).join(' / ')}`;
  }

  function normalizePair(pair) {
    return pair[0] <= pair[1] ? [pair[0], pair[1]] : [pair[1], pair[0]];
  }

  function comparePairs(left, right) {
    if (left[0] !== right[0]) return left[0] - right[0];
    return left[1] - right[1];
  }

  function combinations(items, size) {
    if (size === 0) return [[]];
    if (items.length < size) return [];
    if (items.length === size) return [items.slice()];
    const [head, ...tail] = items;
    return combinations(tail, size - 1)
      .map((combo) => [head, ...combo])
      .concat(combinations(tail, size));
  }

  function generateMatchings(edges) {
    if (!edges.length) return [[]];
    const [first, ...rest] = edges;
    const matchings = [];
    rest.forEach((second, secondIndex) => {
      const remaining = rest.filter((_, index) => index !== secondIndex);
      generateMatchings(remaining).forEach((matching) => {
        matchings.push([normalizePair([first, second]), ...matching]);
      });
    });
    return matchings;
  }

  function shuffleArray(items) {
    const shuffled = items.slice();
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      const value = shuffled[index];
      shuffled[index] = shuffled[swapIndex];
      shuffled[swapIndex] = value;
    }
    return shuffled;
  }

  function maskToDirs(mask) {
    const dirs = [];
    const lattice = getLattice();
    for (let dir = 0; dir < lattice.sides; dir += 1) {
      if (mask & (1 << dir)) dirs.push(dir);
    }
    return dirs;
  }

  // Link tiles are ordered edge pairs; dual graph tiles keep center-to-edge spokes.
  function tileFromPairs(pairs) {
    return pairs.map((pair) => [pair[0], pair[1]]);
  }

  function vertexTileFromDirs(dirs) {
    return {
      type: 'vertex',
      edges: normalizeDirs(dirs)
    };
  }

  function cloneTile(tile) {
    if (tile == null) return null;
    if (isVertexTileValue(tile)) return vertexTileFromDirs(normalizeVertexTile(tile));
    const arcs = normalizeTile(tile);
    return arcs.map((pair) => [pair[0], pair[1]]);
  }

  function normalizeTile(tile) {
    if (typeof tile === 'number') return tileFromMask(tile);
    if (!Array.isArray(tile)) return [];
    const sides = getLattice().sides;
    return tile
      .map((pair) => {
        if (!Array.isArray(pair) || pair.length < 2) return null;
        const first = normalizeDir(pair[0], sides);
        const second = normalizeDir(pair[1], sides);
        if (first === second) return null;
        return [first, second];
      })
      .filter(Boolean);
  }

  function isVertexTileValue(tile) {
    return !!tile
      && typeof tile === 'object'
      && !Array.isArray(tile)
      && (
        tile.type === 'vertex'
        || Array.isArray(tile.edges)
        || Array.isArray(tile.spokes)
        || Array.isArray(tile.vertex)
      );
  }

  function normalizeVertexTile(tile) {
    if (typeof tile === 'number') return maskToDirs(tile);
    if (Array.isArray(tile)) {
      if (tile.some((entry) => Array.isArray(entry))) return [];
      return normalizeDirs(tile);
    }
    if (!tile || typeof tile !== 'object') return [];
    const dirs = Array.isArray(tile.edges)
      ? tile.edges
      : (Array.isArray(tile.spokes) ? tile.spokes : tile.vertex);
    return normalizeDirs(Array.isArray(dirs) ? dirs : []);
  }

  function normalizeDirs(dirs) {
    const sides = getLattice().sides;
    return Array.from(new Set((dirs || [])
      .map((dir) => normalizeDir(dir, sides))
      .filter((dir) => Number.isInteger(dir))))
      .sort((left, right) => left - right);
  }

  function vertexTileHasSpoke(index, dir) {
    return normalizeVertexTile(state.tiles[index]).includes(normalizeDir(dir, getLattice().sides));
  }

  function tileHasEdgeAt(index, dir) {
    if (index < 0 || index >= state.tiles.length) return false;
    return !!(tileToMask(state.tiles[index]) & (1 << normalizeDir(dir, getLattice().sides)));
  }

  function setVertexTileSpoke(index, dir, present, allowCreate = false) {
    if (index < 0 || index >= state.tiles.length) return false;
    const tile = state.tiles[index];
    if (!isVertexTileValue(tile) && !(allowCreate && isTileEmpty(tile))) return false;
    const dirs = normalizeVertexTile(state.tiles[index]);
    const normalized = normalizeDir(dir, getLattice().sides);
    const hasDir = dirs.includes(normalized);
    if (present === hasDir && isVertexTileValue(state.tiles[index])) return false;
    const next = present
      ? normalizeDirs(dirs.concat([normalized]))
      : dirs.filter((item) => item !== normalized);
    const nextTile = vertexTileFromDirs(next);
    if (tilesEqual(state.tiles[index], nextTile)) return false;
    state.tiles[index] = nextTile;
    return true;
  }

  function normalizeEditMode(mode) {
    if (mode === 'randonize') return 'randomize';
    return ['rotate', 'reorder', 'randomize'].includes(mode) ? mode : 'rotate';
  }

  function normalizeDiagramType(type) {
    return type === 'dual' || type === 'dualGraph' || type === 'dual-graph' ? 'dual' : 'link';
  }

  function normalizeBoundaryMode(mode) {
    if (mode === true || mode === 'true' || mode === 'wrapped') return 'wrapped';
    if (mode === 'glued' || mode === 'glue' || mode === 'background') return 'glued';
    return 'grid';
  }

  function boundaryModeLabel() {
    if (state.boundaryMode === 'wrapped') return 'wrapped';
    if (state.boundaryMode === 'glued') return 'glued';
    return 'grid';
  }

  function syncInputModeForBoundaryChange(oldMode, nextMode) {
    if (nextMode === 'glued' && oldMode !== 'glued') {
      if (state.inputMode !== 'background') state.backgroundReturnInputMode = state.inputMode;
      state.inputMode = 'background';
      return;
    }
    if (oldMode === 'glued' && nextMode !== 'glued' && state.inputMode === 'background') {
      state.inputMode = normalizeInputMode(state.backgroundReturnInputMode || 'draw');
    }
  }

  function isDualGraph() {
    return state.diagramType === 'dual';
  }

  function canShowSeifertSurface() {
    return state.diagramType === 'link' || state.diagramType === 'dual';
  }

  function isTilingMode() {
    return state.inputMode === 'tiling';
  }

  function isDecorationMode() {
    return state.inputMode === 'decoration' && isDualGraph();
  }

  function isDrawGestureAction() {
    return !isDualGraph() || state.drawAction === 'edge';
  }

  function normalizeInputMode(mode) {
    if (mode === 'drag') return 'tiling';
    if (mode === 'decoration') return isDualGraph() ? 'decoration' : 'draw';
    if (mode === 'background') return isGluedBoundaryMode() ? 'background' : 'draw';
    return ['draw', 'tiling', 'pick', 'import'].includes(mode) ? mode : 'draw';
  }

  function normalizeBackgroundAction(action) {
    if (action === 'boundary' || action === 'add-boundary' || action === 'addBoundary') return 'boundary';
    if (
      action === 'glue-boundary'
      || action === 'glueBoundary'
      || action === 'glued-boundary'
      || action === 'gluedBoundary'
    ) return 'glue-boundary';
    if (
      action === 'reverse-glue'
      || action === 'reverseGlue'
      || action === 'reverse-arrows'
      || action === 'reverseArrows'
    ) return hasGluedBoundaryPairs() ? 'reverse-glue' : 'tile';
    if (action === 'billiard' || action === 'loops') return action;
    return 'tile';
  }

  function normalizeSeifertBandWidth(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_SEIFERT_BAND_WIDTH;
    return clamp(number, MIN_SEIFERT_BAND_WIDTH, MAX_SEIFERT_BAND_WIDTH);
  }

  function normalizeSeifertSurfaceColor(value, fallback = DEFAULT_SEIFERT_SURFACE_COLOR) {
    return normalizeHexColor(value, fallback);
  }

  function normalizeHexColor(value, fallback) {
    const color = String(value || '').trim();
    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : fallback;
  }

  function colorWithAlpha(color, alpha) {
    const rgb = hexToRgb(color);
    if (!rgb) return color;
    return `rgba(${rgb.r},${rgb.g},${rgb.b},${clamp(alpha, 0, 1)})`;
  }

  function darkenHexColor(color, factor) {
    const rgb = hexToRgb(color);
    if (!rgb) return color;
    const amount = clamp(factor, 0, 1);
    return rgbToHex(
      Math.round(rgb.r * amount),
      Math.round(rgb.g * amount),
      Math.round(rgb.b * amount)
    );
  }

  function hexToRgb(color) {
    const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(color || '').trim());
    if (!match) return null;
    return {
      r: parseInt(match[1], 16),
      g: parseInt(match[2], 16),
      b: parseInt(match[3], 16)
    };
  }

  function rgbToHex(r, g, b) {
    return `#${[r, g, b].map((channel) => Math.round(clamp(channel, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
  }

  function normalizeBackgroundCuspMarkerScale(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_BACKGROUND_CUSP_MARKER_SCALE;
    return clamp(number, 0.35, 1.4);
  }

  function normalizeBackgroundBilliardSpeed(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_BACKGROUND_BILLIARD_SPEED;
    return clamp(number, 0.02, 0.38);
  }

  function normalizeBackgroundBilliardTrailLength(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_BACKGROUND_BILLIARD_TRAIL_LENGTH;
    return clamp(Math.round(number), 0, DEFAULT_BACKGROUND_BILLIARD_TRAIL_INFINITY);
  }

  function isInfiniteBackgroundBilliardTrailLength(value) {
    return normalizeBackgroundBilliardTrailLength(value) >= DEFAULT_BACKGROUND_BILLIARD_TRAIL_INFINITY;
  }

  function normalizeBackgroundBilliardArrowLength(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return DEFAULT_BACKGROUND_BILLIARD_ARROW_LENGTH;
    return clamp(Math.round(number), 0, 40);
  }

  function normalizeBackgroundBilliardHitMarkers(value) {
    const normalized = String(value || '').toLowerCase();
    if (normalized === 'none') return 'none';
    if (normalized === 'boundary' || normalized === 'boundary-glued' || normalized === 'glued') return 'boundary';
    return DEFAULT_BACKGROUND_BILLIARD_HIT_MARKERS;
  }

  function normalizeBackgroundChainLength(value) {
    const number = Number(value);
    const lattice = getLattice();
    const maxLength = Math.max(1, state.rows * state.cols * lattice.sides);
    if (!Number.isFinite(number)) return 1;
    return clamp(Math.round(number), 1, maxLength);
  }

  function normalizeDualGraphLayoutMethod(method) {
    const value = String(method || '').toLowerCase();
    if (value === 'shell') return 'shell';
    if (value === 'spectral') return 'spectral';
    if (value === 'kamada' || value === 'kamada-kawai' || value === 'kamada_kawai' || value === 'kk') return 'kamada-kawai';
    return 'force';
  }

  function normalizeDualGraphDegenerationInitialLayout(method) {
    const value = normalizeDualGraphLayoutMethod(method);
    return value === 'force' ? 'shell' : value;
  }

  function setupCalculatorInputSettings() {
    const api = typeof window !== 'undefined' ? window.CalculatorInputSettings : null;
    if (!api || api.getSession('mosaic')) return;
    const sessionRef = { current: null };
    const clickAction = (id) => () => {
      const button = document.getElementById(id);
      if (!button || button.disabled || button.hidden || button.closest('[hidden]')) return false;
      button.click();
      return true;
    };
    const enabledButton = (id) => () => {
      const button = document.getElementById(id);
      return !!(button && !button.disabled && !button.hidden && !button.closest('[hidden]'));
    };
    const actionProvider = () => {
      return [
        {
          id: 'primary', group: 'Current task', label: 'Compute current panel',
          description: 'Runs the primary action in the focused or most recently used panel.',
          defaultBindings: ['Mod+Enter'], allowInEditable: true, storageProfile: 'global',
          trigger: () => sessionRef.current?.triggerPrimary('[data-shortcut-primary]') || false
        },
        { id: 'clear-board', group: 'Board', label: 'Clear board', description: 'Clears the board using its existing state rules.', defaultBindings: [], storageProfile: 'global', trigger: clickAction('clear-board'), enabled: enabledButton('clear-board') },
        { id: 'clear-billiard-background', group: 'Board', label: 'Clear billiard background', description: 'Clears the current billiard background.', defaultBindings: [], storageProfile: 'global', trigger: clickAction('background-billiard-clear'), enabled: enabledButton('background-billiard-clear') },
        { id: 'clear-decorations', group: 'Board', label: 'Clear decorations', description: 'Clears the current board decorations.', defaultBindings: [], storageProfile: 'global', trigger: clickAction('clear-decorations'), enabled: enabledButton('clear-decorations') },
        { id: 'reset-layout', group: 'Layout', label: 'Reset layout', description: 'Resets the computed layout.', defaultBindings: [], storageProfile: 'global', trigger: clickAction('reset-layout'), enabled: enabledButton('reset-layout') }
      ];
    };
    sessionRef.current = api.register({
      pageId: 'mosaic',
      actionProvider,
      profileProvider: () => getLattice().shape === 'square' ? 'square' : 'hex',
      profileLabel: (profile) => profile === 'square' ? 'square grid' : 'hex grid',
      pointerHints: [
        { input: 'Primary click / drag', description: 'Draw, select, move, or trace according to the active Mosaic mode.' },
        { input: 'Secondary click', description: 'Uses the mode-specific alternate canvas action when available.' },
        { input: 'Wheel / trackpad', description: 'Scrolls the page and settings panels.' }
      ]
    });
  }

  function normalizeHalfEdgeLabelStyle(style) {
    return ['number', 'letter', 'point', 'roman'].includes(style) ? style : 'number';
  }

  function normalizeDrawAction(action) {
    if (action === 'randonize') return 'randomize';
    if (['reorder', 'rotate', 'randomize'].includes(action)) return action;
    if (!isDualGraph()) return 'reorder';
    return action === 'vertex' ? 'vertex' : 'edge';
  }

  function normalizeKnotCodeKind(kind) {
    if (kind === 'pt') return 'dt';
    return ['pd', 'dt', 'braid'].includes(kind) ? kind : 'pd';
  }

  function normalizeDir(dir, sides) {
    if (typeof dir === 'string') {
      const normalized = dir.trim().toUpperCase();
      const named = getLattice().dirNames.findIndex((name) => name.toUpperCase() === normalized);
      if (named >= 0) return named;
    }
    const parsed = Number(dir);
    if (!Number.isFinite(parsed)) return 0;
    return modulo(Math.trunc(parsed), sides);
  }

  function tileFromMask(mask) {
    const dirs = maskToDirs(mask);
    const pairs = [];
    for (let index = 0; index + 1 < dirs.length; index += 2) {
      pairs.push([dirs[index], dirs[index + 1]]);
    }
    return pairs;
  }

  function tileToMask(tile) {
    if (typeof tile === 'number') return tile || 0;
    const arcMask = normalizeTile(tile).reduce((mask, pair) => (
      mask | (1 << pair[0]) | (1 << pair[1])
    ), 0);
    const spokeMask = normalizeVertexTile(tile).reduce((mask, dir) => (
      mask | (1 << dir)
    ), 0);
    return arcMask | spokeMask;
  }

  function isTileEmpty(tile) {
    return tile == null;
  }

  function tilesEqual(left, right) {
    if (left == null || right == null) return left == null && right == null;
    if (isVertexTileValue(left) || isVertexTileValue(right)) {
      const leftDirs = normalizeVertexTile(left);
      const rightDirs = normalizeVertexTile(right);
      return leftDirs.length === rightDirs.length
        && leftDirs.every((dir, index) => dir === rightDirs[index]);
    }
    const leftTile = normalizeTile(left);
    const rightTile = normalizeTile(right);
    if (leftTile.length !== rightTile.length) return false;
    return leftTile.every((pair, index) => (
      pair[0] === rightTile[index][0]
      && pair[1] === rightTile[index][1]
    ));
  }

  function rotateTileValue(tile, steps) {
    if (tile == null) return null;
    if (isVertexTileValue(tile)) {
      const lattice = getLattice();
      const normalized = ((steps % lattice.sides) + lattice.sides) % lattice.sides;
      return vertexTileFromDirs(normalizeVertexTile(tile).map((dir) => (dir + normalized) % lattice.sides));
    }
    const arcs = normalizeTile(tile);
    if (!arcs.length) return [];
    const lattice = getLattice();
    const normalized = ((steps % lattice.sides) + lattice.sides) % lattice.sides;
    return arcs.map((pair) => [
      (pair[0] + normalized) % lattice.sides,
      (pair[1] + normalized) % lattice.sides
    ]);
  }

  function maskFromDirs(dirs) {
    return dirs.reduce((mask, dir) => mask | (1 << dir), 0);
  }

  function neighbor(row, col, dir, rows, cols, lattice = getLattice(), wrapped = state.wrapped) {
    if (lattice.shape === 'hex') return hexNeighbor(row, col, dir, rows, cols, wrapped);

    const offsets = getOffsets(row, lattice);
    const nextRow = row + offsets[dir][0];
    const nextCol = col + offsets[dir][1];
    if (wrapped) {
      return {
        row: modulo(nextRow, rows),
        col: modulo(nextCol, cols)
      };
    }
    if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) return null;
    return { row: nextRow, col: nextCol };
  }

  function hexNeighbor(row, col, dir, rows, cols, wrapped) {
    const axial = offsetToAxial(row, col);
    const delta = HEX_AXIAL_DELTAS[dir];
    let nextQ = axial.q + delta[0];
    let nextR = axial.r + delta[1];
    if (wrapped) {
      nextQ = modulo(nextQ, cols);
      nextR = modulo(nextR, rows);
      return axialToOffset(nextQ, nextR, cols);
    }

    const nextRow = nextR;
    const nextCol = nextQ + Math.floor(nextR / 2);
    if (nextRow < 0 || nextRow >= rows || nextCol < 0 || nextCol >= cols) return null;
    return { row: nextRow, col: nextCol };
  }

  function offsetToAxial(row, col) {
    return {
      q: col - Math.floor(row / 2),
      r: row
    };
  }

  function axialToOffset(q, r, cols) {
    return {
      row: r,
      col: modulo(q + Math.floor(r / 2), cols)
    };
  }

  function getOffsets(row, lattice) {
    if (lattice.shape === 'square') {
      return [[0, 1], [1, 0], [0, -1], [-1, 0]];
    }
    const evenRow = row % 2 === 0;
    return evenRow
      ? [[0, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]]
      : [[0, 1], [1, 1], [1, 0], [0, -1], [-1, 0], [-1, 1]];
  }

  function indexOf(row, col, cols) {
    return row * cols + col;
  }

  function find(parent, item) {
    let node = item;
    while (parent[node] !== node) {
      parent[node] = parent[parent[node]];
      node = parent[node];
    }
    return node;
  }

  function union(parent, rank, left, right) {
    let rootLeft = find(parent, left);
    let rootRight = find(parent, right);
    if (rootLeft === rootRight) return false;
    if (rank[rootLeft] < rank[rootRight]) {
      const temp = rootLeft;
      rootLeft = rootRight;
      rootRight = temp;
    }
    parent[rootRight] = rootLeft;
    if (rank[rootLeft] === rank[rootRight]) rank[rootLeft] += 1;
    return true;
  }

  function findParity(parent, parity, item) {
    if (parent[item] === item) return { root: item, value: 0 };
    const info = findParity(parent, parity, parent[item]);
    parity[item] ^= info.value;
    parent[item] = info.root;
    return {
      root: parent[item],
      value: parity[item]
    };
  }

  function unionParity(parent, rank, parity, left, right, difference) {
    const leftInfo = findParity(parent, parity, left);
    const rightInfo = findParity(parent, parity, right);
    const requiredDifference = Number(difference) & 1;
    if (leftInfo.root === rightInfo.root) {
      return (leftInfo.value ^ rightInfo.value) === requiredDifference;
    }
    let rootLeft = leftInfo.root;
    let rootRight = rightInfo.root;
    let valueLeft = leftInfo.value;
    let valueRight = rightInfo.value;
    if (rank[rootLeft] < rank[rootRight]) {
      const tempRoot = rootLeft;
      rootLeft = rootRight;
      rootRight = tempRoot;
      const tempValue = valueLeft;
      valueLeft = valueRight;
      valueRight = tempValue;
    }
    parent[rootRight] = rootLeft;
    parity[rootRight] = valueLeft ^ valueRight ^ requiredDifference;
    if (rank[rootLeft] === rank[rootRight]) rank[rootLeft] += 1;
    return true;
  }

  function gcd(left, right) {
    let a = Math.abs(Math.trunc(left));
    let b = Math.abs(Math.trunc(right));
    while (b) {
      const next = a % b;
      a = b;
      b = next;
    }
    return a || 1;
  }

  function tilePoints(x, y, radius) {
    const lattice = getLattice();
    if (lattice.shape === 'square') return squarePoints(x, y, radius);
    return hexPoints(x, y, radius, lattice);
  }

  function edgeSegmentPoints(x, y, dir, radius) {
    const lattice = getLattice();
    const points = tilePoints(x, y, radius);
    if (lattice.shape === 'square') {
      const start = points[(dir + 1) % lattice.sides];
      const end = points[(dir + 2) % lattice.sides];
      return { start, end };
    }
    return {
      start: points[modulo(dir - 1, lattice.sides)],
      end: points[dir]
    };
  }

  function squarePoints(x, y, radius) {
    return [
      { x: x - radius, y: y - radius },
      { x: x + radius, y: y - radius },
      { x: x + radius, y: y + radius },
      { x: x - radius, y: y + radius }
    ];
  }

  function hexPoints(x, y, radius, lattice) {
    return lattice.vertexAngles.map((angle) => ({
      x: x + Math.cos(angle) * radius,
      y: y + Math.sin(angle) * radius
    }));
  }

  function edgePoint(x, y, dir, distance) {
    const angle = getLattice().angles[dir];
    return {
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance
    };
  }

  function drawArcPath(ctx, cell, pair, radius) {
    const path = getArcPath(cell, pair, radius);
    if (!path) return null;

    ctx.beginPath();
    ctx.moveTo(path.start.x, path.start.y);
    if (path.type === 'line') {
      ctx.lineTo(path.end.x, path.end.y);
    } else if (path.type === 'arc') {
      ctx.arc(path.center.x, path.center.y, path.arcRadius, path.startAngle, path.endAngle, path.anticlockwise);
    } else {
      ctx.quadraticCurveTo(path.control.x, path.control.y, path.end.x, path.end.y);
    }
    ctx.stroke();
    return path;
  }

  function getArcPath(cell, pair, radius) {
    const lattice = getLattice();
    const a = modulo(pair[0], lattice.sides);
    const b = modulo(pair[1], lattice.sides);
    const distance = edgeConnectionDistance(radius);
    const start = edgePoint(cell.x, cell.y, a, distance);
    const end = edgePoint(cell.x, cell.y, b, distance);

    if (lattice.opposite[a] === b) {
      return { type: 'line', start, end };
    }

    const angleA = lattice.angles[a];
    const angleB = lattice.angles[b];
    const tangentA = { x: Math.cos(angleA), y: Math.sin(angleA) };
    const tangentB = { x: Math.cos(angleB), y: Math.sin(angleB) };
    const normalA = { x: -tangentA.y, y: tangentA.x };
    const normalB = { x: -tangentB.y, y: tangentB.x };
    const center = lineIntersection(start, normalA, end, normalB);

    if (!center) {
      return { type: 'quadratic', start, end, control: { x: cell.x, y: cell.y } };
    }

    const arcRadius = Math.hypot(start.x - center.x, start.y - center.y);
    if (!Number.isFinite(arcRadius) || arcRadius < 0.001 || arcRadius > radius * 8) {
      return { type: 'quadratic', start, end, control: { x: cell.x, y: cell.y } };
    }

    const startAngle = Math.atan2(start.y - center.y, start.x - center.x);
    const endAngle = Math.atan2(end.y - center.y, end.x - center.x);
    const clockwise = moduloAngle(endAngle - startAngle);
    const anticlockwise = moduloAngle(startAngle - endAngle);
    const useAnticlockwise = anticlockwise < clockwise;
    return {
      type: 'arc',
      start,
      end,
      center,
      arcRadius,
      startAngle,
      endAngle,
      anticlockwise: useAnticlockwise,
      sweep: useAnticlockwise ? anticlockwise : clockwise
    };
  }

  function edgeConnectionDistance(radius) {
    return getLattice().shape === 'square' ? radius : radius * Math.sqrt(3) / 2;
  }

  function lineIntersection(pointA, vectorA, pointB, vectorB) {
    const cross = (vectorA.x * vectorB.y) - (vectorA.y * vectorB.x);
    if (Math.abs(cross) < 0.0001) return null;
    const dx = pointB.x - pointA.x;
    const dy = pointB.y - pointA.y;
    const distance = ((dx * vectorB.y) - (dy * vectorB.x)) / cross;
    return {
      x: pointA.x + (vectorA.x * distance),
      y: pointA.y + (vectorA.y * distance)
    };
  }

  function circle(ctx, x, y, radius) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
      const xi = polygon[i].x;
      const yi = polygon[i].y;
      const xj = polygon[j].x;
      const yj = polygon[j].y;
      const intersects = ((yi > point.y) !== (yj > point.y))
        && (point.x < ((xj - xi) * (point.y - yi) / (yj - yi)) + xi);
      if (intersects) inside = !inside;
    }
    return inside;
  }

  function getPalette() {
    const styles = getComputedStyle(document.documentElement);
    return {
      border: styles.getPropertyValue('--border').trim() || '#d8d0c4',
      text: styles.getPropertyValue('--text').trim() || '#1a1612',
      muted: styles.getPropertyValue('--muted').trim() || '#7a6f65',
      accent: styles.getPropertyValue('--accent').trim() || '#3d6b4f',
      accent2: styles.getPropertyValue('--accent2').trim() || '#8b3a2a'
    };
  }

  function getMosaicTheme(palette) {
    return {
      pipe: MOSAIC_THEME.pipe
    };
  }

  function getLattice() {
    return LATTICES[state.lattice] || LATTICES.hexagonal;
  }

  function isPeriodicWrappedView() {
    return state.wrapped && state.wrappedViewMode === 'periodic';
  }

  function toRadians(degrees) {
    return degrees * Math.PI / 180;
  }

  function moduloAngle(angle) {
    return modulo(angle, Math.PI * 2);
  }

  function signedAngleBetween(from, to) {
    const angle = Math.atan2((from.x * to.y) - (from.y * to.x), (from.x * to.x) + (from.y * to.y));
    if (!Number.isFinite(angle)) return 0;
    if (angle > Math.PI) return angle - (Math.PI * 2);
    if (angle < -Math.PI) return angle + (Math.PI * 2);
    return angle;
  }

  function modulo(value, size) {
    return ((value % size) + size) % size;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function clampInt(value, min, max, fallback) {
    const parsed = Number.parseInt(value, 10);
    if (!Number.isFinite(parsed)) return fallback;
    return clamp(parsed, min, max);
  }

  function roundExportNumber(value, decimals = 4) {
    const number = Number(value);
    if (!Number.isFinite(number)) return 0;
    const scale = 10 ** Math.max(0, Math.trunc(decimals));
    const rounded = Math.round(number * scale) / scale;
    return Object.is(rounded, -0) ? 0 : rounded;
  }

  function debounce(callback, delay) {
    let timer = null;
    return function debounced(...args) {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => callback.apply(this, args), delay);
    };
  }

  function setTestBoard(options = {}) {
    const rows = clampInt(options.rows, MIN_BOARD, MAX_BOARD, 4);
    const cols = clampInt(options.cols, MIN_BOARD, MAX_BOARD, 4);
    state.rows = rows;
    state.cols = cols;
    state.lattice = LATTICES[options.lattice] ? options.lattice : 'square';
    state.diagramType = normalizeDiagramType(options.diagramType || 'link');
    state.boundaryMode = normalizeBoundaryMode(options.boundary || options.boundaryMode || 'glued');
    state.wrapped = state.boundaryMode === 'wrapped';
    state.inputMode = normalizeInputMode(options.inputMode || 'background');
    state.backgroundAction = normalizeBackgroundAction(options.backgroundAction || 'tile');
    state.backgroundMetric = normalizeBackgroundMetric(options.backgroundMetric || options.metric);
    state.hyperbolicMetricMethod = options.hyperbolicMetricMethod === 'fem' ? 'fem' : 'discrete';
    state.hyperbolicMetricRefinement = options.hyperbolicMetricRefinement || 'auto';
    state.hyperbolicMetricHeatmap = 'off';
    state.hyperbolicMetricResult = null;
    state.hyperbolicMetricStatus = 'idle';
    state.hyperbolicMetricMessage = '';
    state.hyperbolicMetricTopologyKey = '';
    state.backgroundBilliard = resetBackgroundBilliardState();
    state.showGlueFlaps = !!options.showGlueFlaps;
    state.glueFlapTargetOnHover = options.glueFlapTargetOnHover !== false;
    state.tiles = Array(rows * cols).fill(null);
    state.removedTiles = importedIndexSetForTest(options.removedTiles || options.removed || [], rows, cols);
    state.inputHoles = importedIndexSetForTest(options.inputHoles || options.holes || [], rows, cols);
    state.cutEdges = importCutEdges({ cutEdges: options.cutEdges || options.cuts || [] }, rows, cols);
    state.gluedEdges = importGluedEdges({ gluedEdges: options.gluedEdges || options.glue || [] }, rows, cols);
    clearGluedBoundaryHover();
    pruneInputHoles();
  }

  function setTestGeometry(options = {}) {
    const radius = Number(options.radius) || 10;
    const cssScale = Number(options.cssScale) > 0 ? Number(options.cssScale) : 1;
    geometry = {
      width: options.width || 80,
      height: options.height || 60,
      radius,
      cssScale,
      dpr: Number(options.dpr) > 0 ? Number(options.dpr) : cssScale,
      devicePixelRatio: Number(options.devicePixelRatio) > 0 ? Number(options.devicePixelRatio) : 1,
      displayedWidth: (options.width || 80) * cssScale,
      cells: Array.isArray(options.cells) ? options.cells.map((cell) => ({ ...cell })) : []
    };
  }

  function importedIndexSetForTest(entries, rows, cols) {
    const indices = new Set();
    (Array.isArray(entries) ? entries : []).forEach((entry) => {
      const index = importedEndpointIndex(entry, rows, cols);
      if (index >= 0) indices.add(index);
    });
    return indices;
  }

  const api = {
    analyzeBackgroundHomology,
    classifyBackgroundCircle,
    classifySelectedBackgroundKnot,
    loadCatalogPreset: loadSelectedImportPreset,
    __test: {
      curvePicture, renderAlgebraicCurveVisualization, projectPointToSegment,
      calculateGraphLayout, fitGraph, settleGraph, drawLayoutEdgePath, graphPosition, nearestGraphEdge, dualGraphDataFromStandardGraph,
      renderDualGraphVisualization, handleDualGraphPointerDown, handleDualGraphPointerMove, handleDualGraphPointerUp,
      reconnectTile,
      state,
      refs,
      drawUniversalCover, spaceView, syncLift, publishBall, changeCoverPicture, advanceCover, resumeCover, setBackgroundMetric, normalizeBackgroundMetric, requestHyperbolicMetric, cancelHyperbolicMetricWorker,
      stepBackgroundBilliardAnimation, toggleBackgroundBilliardPlayback,
      motionBoard, backgroundBilliardStatusText, importBackgroundBilliardState,
      toggleBackgroundTile, toggleGlueBoundary, toggleGlueBoundaryMulti, beginSecondGlueBoundaryChain,
      reverseGluedBoundaryGroupAt, analyzeBackgroundSpace,
      applyBackgroundBilliardBoundaryHit,
      appendBackgroundBilliardTrailPoint,
      clearBackgroundBilliard,
      buildCompactBackgroundExport, buildExportText, buildFullExport,
      inputHolesForExport,
      gluedBoundaryHoverAtClientPoint,
      glueFlapHoverAtBoardPoint,
      updateGluedBoundaryHover,
      clearGluedBoundaryHover,
      drawGluedBoundaryPairs,
      glueFlapPairLabels,
      alphabeticGlueFlapSuffix,
      defaultGlueFlapBaseAngle,
      glueFlapGeometry,
      straightGlueFlapGroupGeometry,
      mainCanvasRenderMetrics,
      importedDisplaySettings,
      importedWrappedViewMode,
      setTestGeometry,
      clearDecorationsForKnotLinkImport,
      normalizeBackgroundAction,
      backgroundHomologySnapshot,
      homologyGroupText, get loopView() { return loopState(); }, basisCurves, loopClass, toggleRelax, closePenLoop, loopSnapshot, restoreLoops, localBall, projectBall,
      knotComponentArcLoop,
      computeBackgroundQuotientVertices,
      computeDisplayedBackgroundCuspVertices,
      backgroundCuspDisplayPositions,
      backgroundCuspDisplayLayout,
      backgroundCuspHitAtBoardPoint,
      hyperbolicMetricEligibility,
      hyperbolicMetricSurfaceSnapshot,
      hyperbolicMetricTopologyKey,
      hyperbolicGeodesicRk4,
      advanceBackgroundBilliard,
      advanceHyperbolicBackgroundBilliard,
      restartBackgroundBilliardFromLaunch,
      backgroundBilliardLaunchFromPosition,
      normalizeExportImportPayload,
      refreshExport,
      setTestBoard,
      hitTest,
      toggleInputHole
    }
  };

  if (typeof window !== 'undefined') window.MosaicCalculator = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();

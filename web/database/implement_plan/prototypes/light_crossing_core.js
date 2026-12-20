(function (root, factory) {
  const api = factory(typeof module === 'undefined' ? root.RamifiedLightView : require('../../js/ramified_minigames_light_view'));
  if (typeof module !== 'undefined') module.exports = api;
  root.LightCrossing = api;
})(globalThis, function (Light) {
  'use strict';
  const {apply, inverse, compose, IDENTITY} = Light;
  const CLEARANCE = .12;
  const EPS = 1e-10;
  const directions = [{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
  const add = (a,b) => ({x:a.x+b.x,y:a.y+b.y});
  const sub = (a,b) => ({x:a.x-b.x,y:a.y-b.y});
  const mul = (a,k) => ({x:a.x*k,y:a.y*k});
  const length = a => Math.hypot(a.x,a.y);
  const vector = (F,v) => ({x:F[0]*v.x+F[2]*v.y,y:F[1]*v.x+F[3]*v.y});
  const key = p => `${p.x},${p.y}`;
  const center = cell => add(cell,{x:.5,y:.5});
  const equal = (a,b) => a.every((v,i)=>Math.abs(v-b[i])<EPS);

  function range(s) {
    const [a,b=a] = s.split('..').map(Number);
    return Array.from({length:Math.abs(b-a)+1},(_,i)=>a+i*(b>=a?1:-1));
  }
  function parseCells(s='') {
    return s.split(';').filter(part=>part.trim()).map(part=>{
      const [row,col] = part.trim().split(',').map(Number);
      return {x:col-1,y:row-1};
    });
  }
  function parsePreset(preset) {
    const [rows,cols] = preset.size.split('x').map(Number);
    const groups = [];
    const edges = s => {
      const [r,c,d] = s.trim().split(',');
      return range(r).flatMap(row=>range(c).map(col=>({row,col,dir:'ESWN'.indexOf(d)})));
    };
    const gluedEdges = preset.glue.split(';').flatMap(group=>{
      const [name,definition] = group.trim().split(':');
      const [a,b] = definition.split('=').map(edges);
      return a.map((first,i)=>{groups.push(name);return {first,second:b[i]};});
    });
    const doors = Light.buildDoors({gluedEdges},{glueFirstArrowReversed:()=>false,glueSecondArrowReversed:()=>true});
    const removed = new Set(parseCells(preset.removed).map(key));
    const board = {rows,cols,doors,groups,removed,branches:[],doorAt:new Map()};
    for (const field of ['ice','boxes','players','targets']) board[field] = parseCells(preset.sokoban[field]);
    for (const door of doors) board.doorAt.set(`${door.edge.col-1},${door.edge.row-1},${door.edge.dir}`,door);
    board.branches = findBranches(board);
    return board;
  }
  function validCell(board,cell) {
    return cell.x>=0 && cell.y>=0 && cell.x<board.cols && cell.y<board.rows && !board.removed.has(key(cell));
  }
  function incidentCells(board,p) {
    return [Math.floor(p.x),Math.ceil(p.x)-1].flatMap(x=>[Math.floor(p.y),Math.ceil(p.y)-1].map(y=>({x,y})))
      .filter(cell=>validCell(board,cell));
  }
  function createState(board,p=center(board.players[0]),cell=incidentCells(board,p)[0]) {
    if (!cell) throw new Error('Light must start on the board');
    return {board,p:{...p},cell:{...cell},F:IDENTITY.slice(),crossings:[]};
  }

  // Follow one short segment, consuming its remainder in each successive cell.
  // The explicit cell disambiguates points exactly on a grid edge or vertex.
  function step(state,delta,result) {
    let remaining = vector(inverse(state.F),delta);
    for (let i=0;i<16 && length(remaining)>EPS;i++) {
      const {p,cell,board} = state;
      const tx = remaining.x>EPS ? (cell.x+1-p.x)/remaining.x : remaining.x<-EPS ? (cell.x-p.x)/remaining.x : Infinity;
      const ty = remaining.y>EPS ? (cell.y+1-p.y)/remaining.y : remaining.y<-EPS ? (cell.y-p.y)/remaining.y : Infinity;
      const t = Math.min(tx,ty);
      if (t>1+EPS) {state.p=add(p,remaining);return;}
      const f = Math.max(0,Math.min(1,t));
      const dir = tx<=ty ? (remaining.x>0?0:2) : (remaining.y>0?1:3);
      const axis = dir%2 ? 'y' : 'x';
      const hit = add(p,mul(remaining,f));
      hit[axis] = cell[axis]+(dir<2?1:0);
      state.p = hit;
      remaining = mul(remaining,1-f);
      const door = board.doorAt.get(`${key(cell)},${dir}`);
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
        const neighbor = add(cell,directions[dir]);
        if (validCell(board,neighbor)) state.cell=neighbor;
        else {result.blocked=true;remaining[axis]=0;}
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
        if (distance>=CLEARANCE) continue;
        if (distance<EPS) away=sub(apply(inverse(state.F),previous),vertex);
        if (length(away)<EPS) away=sub(center(state.cell),vertex);
        const outside = add(vertex,mul(away,(CLEARANCE+EPS)/length(away)));
        step(state,vector(state.F,sub(outside,state.p)),result);
        result.pushed=true;
      }
    }
    state.crossings.push(...result);
    return result;
  }

  function probeVertex(board,vertex) {
    const cell = incidentCells(board,vertex)[0];
    const heading = sub(center(cell),vertex);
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
    const onDoor=board.doors.some(door=>Math.abs((p.x-door.a.x)*door.n.x+(p.y-door.a.y)*door.n.y)<1e-8 &&
      p.x>=Math.min(door.a.x,door.b.x)-EPS && p.x<=Math.max(door.a.x,door.b.x)+EPS &&
      p.y>=Math.min(door.a.y,door.b.y)-EPS && p.y<=Math.max(door.a.y,door.b.y)+EPS);
    if (!onDoor) return p;
    const inward=sub(center(cell),p);
    return add(p,mul(inward,1e-4/length(inward)));
  }
  return {parsePreset,createState,walk,probeVertex,drawingPoint,validCell,CLEARANCE};
});

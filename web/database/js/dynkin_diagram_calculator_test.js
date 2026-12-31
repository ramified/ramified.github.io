'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'dynkin_diagram_calculator.js'),'utf8').replace(/\}\)\(\);\s*$/,'return {rankBounds,clampRank,cartanMatrix,positiveRoots,invariants,layoutNodes,parabolicData,quiverOrientationMatches};})();');
const api=vm.runInNewContext(source,{document:{addEventListener(){}},window:{DynkinDiagramGeometry:require('./dynkin_diagram_geometry.js')},console});
const plain=value=>JSON.parse(JSON.stringify(value));
function info(type,rank){const c=api.cartanMatrix(type,rank),roots=api.positiveRoots(c);return {c,roots,info:api.invariants(type,rank,c,roots)};}
const d=info('D',3),a=info('A',3);
assert.equal(api.rankBounds('D').min,2);assert.equal(api.clampRank('D',3),3);
const relabel=[1,0,2]; // D3 center 1 maps to A3 center 2 (one-based labels).
assert.deepEqual(plain(d.c),relabel.map(i=>relabel.map(j=>a.c[i][j])));
assert.deepEqual(d.roots.map(v=>[v[1],v[0],v[2]].join(',')).sort(),a.roots.map(v=>v.join(',')).sort());
for(const key of ['dimension','positiveRoots','roots','coxeter','dualCoxeter','determinant','center'])assert.equal(d.info[key],a.info[key],key);
assert.equal(d.info.dimension,15);assert.equal(d.info.positiveRoots,6);assert.equal(d.info.weylOrder,24n);
assert.deepEqual(plain(d.info.exponents),[1,2,3]);
assert(api.layoutNodes('D',3,900,360).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
const a1=info('A',1);assert.equal(a1.info.dimension,3);assert.equal(a1.info.positiveRoots,1);assert.equal(a1.info.weylOrder,2n);
const b=info('B',2),c=info('C',2);
assert.deepEqual(plain(b.c),[[2,-2],[-1,2]]);assert.deepEqual(plain(c.c),[[2,-1],[-2,2]]);
assert.deepEqual(plain(b.c),plain(c.c).slice().reverse().map(row=>row.slice().reverse()));
for(const key of ['dimension','positiveRoots','roots','coxeter','dualCoxeter','determinant','center'])assert.equal(b.info[key],c.info[key],key);
assert.equal(b.info.dimension,10);assert.equal(b.info.weylOrder,8n);assert.equal(c.info.weylOrder,8n);
for(const type of ['B','C']) {
  assert.equal(api.rankBounds(type).min,1);
  const v=info(type,1);assert.deepEqual(plain(v.c),[[2]]);
  for(const key of ['dimension','positiveRoots','roots','coxeter','dualCoxeter','determinant','center'])assert.equal(v.info[key],a1.info[key],type+'1 '+key);
  assert.equal(v.info.weylOrder,2n);
}
const d2=info('D',2);assert.deepEqual(plain(d2.c),[[2,0],[0,2]]);
assert.equal(d2.info.dimension,6);assert.equal(d2.info.roots,4);assert.equal(d2.info.weylOrder,4n);
assert.deepEqual(plain(d2.info.exponents),[1,1]);assert.equal(d2.info.center,'Z/2Z x Z/2Z');
assert(api.layoutNodes('D',2,900,360).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
for(const indices of [[0],[1],[0,1]]) {
  const p=api.parabolicData('D',2,indices,d2.roots);
  assert.equal(p.dimension,6-indices.length);assert.equal(p.nilradicalDimension,indices.length);
  assert.equal(p.model.flag,indices.length===2?'\\mathfrak{b}\\oplus\\mathfrak{b}':indices[0]===0?'\\mathfrak{b}\\oplus\\mathfrak{sl}_2':'\\mathfrak{sl}_2\\oplus\\mathfrak{b}');
}
assert(api.quiverOrientationMatches({},{}),'an edgeless quiver has period one');

// Exercise the workspace renderer separately from the standalone calculator.
const workspace=fs.readFileSync(require('node:path').join(__dirname,'math_workspace/sources/js/dynkin_diagram_calculator.js'),'utf8')
  .replace(/\}\)\(\);\s*$/,'return {state,render,setArCoordinates,selectDynkinVertex};})();');
const vertices=[],ctx={
  setTransform(){},clearRect(){},fillRect(){},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},arc(){},stroke(){},
  fill(){vertices.push({fill:this.fillStyle});},
  fillText(text){if(/^\d+$/.test(text)) Object.assign(vertices.at(-1),{number:this.fillStyle,outline:this.strokeStyle,width:this.lineWidth});}
};
const controls={'dynkin-canvas':{getContext:()=>ctx}};
const document={addEventListener(){},getElementById(id){return controls[id]??={style:{},setAttribute(){},closest(){return this;}};}};
const panel=vm.runInNewContext(workspace,{document,window:{DynkinDiagramGeometry:require('./dynkin_diagram_geometry.js'),matchMedia:()=>({matches:false}),requestAnimationFrame(){}}});
Object.assign(panel.state,{type:'B',rank:4});
panel.render();
assert.deepEqual(vertices[0],{fill:'#d3e5df',number:'#2f7d70',outline:'#2f7d70',width:1.6});
assert.deepEqual(vertices.slice(1).map(v=>v.fill),['#fffdf8','#fffdf8','#fffdf8'],'unmarked B4 short and long roots have the same fill');

Object.assign(panel.state,{type:'A',quiverMode:true,startingFunctionARMode:true});
panel.render();
const chart=()=>controls['dynkin-starting-function'].innerHTML;
const all=chart();
function checkCoordinates(mode,visible) {
  assert.equal(controls['dynkin-ar-coordinates'].value,mode);
  const mask=Array.from(chart().matchAll(/<span( class="is-hidden-coordinate")? style="grid-row:1;grid-column:(\d+);">/g));
  assert(mask.length>0);
  for(const [,hidden,col] of mask) assert.equal(!hidden,visible.includes(+col),mode+' column '+col);
  assert.equal(chart().replaceAll(' class="is-hidden-coordinate"','').replaceAll(' is-selected',''),all.replaceAll(' is-selected',''),'same vectors, positions and arrows');
}
checkCoordinates('all',[1,2,3,4]);
panel.setArCoordinates('one');panel.selectDynkinVertex(1);
checkCoordinates('one',[2]);
panel.setArCoordinates('several');panel.selectDynkinVertex(3);
checkCoordinates('several',[2,4]);
panel.setArCoordinates('one');
checkCoordinates('one',[4]);
panel.setArCoordinates('all');
checkCoordinates('all',[1,2,3,4]);

// Read the actual grid positions independently of the arrow clipping code.
function digitCenters(html,width,rank) {
  return html.split('<span class="ar-vector-cell"').slice(1).flatMap(cell=>{
    const [,cols,rows]=cell.match(/--ar-vector-cols:(\d+);--ar-vector-rows:(\d+)/);
    const [[,r,c],...digits]=cell.matchAll(/grid-row:(\d+);grid-column:(\d+)/g);
    assert.equal(digits.length,rank);
    return digits.map(([,row,col])=>[
      (c-0.5)*width+(col-(Number(cols)+1)/2)*7,
      (r-0.5)*68+(row-(Number(rows)+1)/2)*13
    ]);
  });
}

// Check separation in pixels along the axes of the digit box or the stroke normal.
function checkStroke(x,y,u,v,centers,label) {
  const dx=u-x,dy=v-y;
  const limit=Math.abs(dx)*13/2+Math.abs(dy)*7/2+4*Math.hypot(dx,dy);
  for(const [cx,cy] of centers) {
    if(cx+7/2+4<=Math.min(x,u) || cx-7/2-4>=Math.max(x,u) ||
       cy+13/2+4<=Math.min(y,v) || cy-13/2-4>=Math.max(y,v)) continue;
    assert(Math.abs(dx*(cy-y)-dy*(cx-x))>=limit,
      label+' stroke '+[x,y,u,v]+' near digit '+[cx,cy]);
  }
}

for(const family of ['A','D','E']) for(let rank={A:2,D:4,E:6}[family];rank<=8;rank++) {
  const type=family==='E'?'E'+rank:family;
  for(const startingFunctionTransposed of [false,true]) {
    Object.assign(panel.state,{type,rank,startingFunctionTransposed});
    panel.render();
    const label=family+rank+(startingFunctionTransposed?' horizontal':' vertical');
    const html=chart(),width=Number(html.match(/--starting-column:(\d+)px/)[1]);
    const columns=Number(html.match(/--ar-vector-cols:(\d+)/)[1]);
    assert.equal(width,Math.max(68,columns*7+10+23),label+' keeps the E6 gap');
    const centers=digitCenters(html,width,rank);
    assert.equal(centers.length,panel.state.roots.length*rank,label);
    const [,svgWidth,svgHeight,paths]=html.match(/<svg class="ar-arrow-lines" viewBox="0 0 (\d+) (\d+)"[^>]*>(.*?)<\/svg>/);
    assert.equal(+svgWidth,Math.ceil(Math.max(...centers.map(([x])=>x))/width)*width,label);
    assert.equal(+svgHeight,Math.ceil(Math.max(...centers.map(([,y])=>y))/68)*68,label);
    assert(paths.includes('<path class="is-dashed"') && paths.includes('<path d='),label);
    for(const [,d] of paths.matchAll(/<path[^>]* d="([^"]+)"/g)) {
      const [x,y,u,v,a,b,tx,ty,c,e]=d.match(/[-\d.]+/g).map(Number);
      const length=Math.hypot(u-x,v-y);
      assert(length>=14,label+' arrow length');
      assert.deepEqual([tx,ty],[u,v],label+' head meets shaft');
      checkStroke(x,y,u,v,centers,label);
      for(const [p,q] of [[a,b],[c,e]]) {
        checkStroke(u,v,p,q,centers,label);
        const back=((u-p)*(u-x)+(v-q)*(v-y))/length;
        const wing=((u-p)*(v-y)-(v-q)*(u-x))/length;
        assert(Math.abs(back-0.12*68)<0.001 && Math.abs(Math.abs(wing)-0.075*68)<0.001,label+' head shape');
      }
    }
  }
}
console.log('PASS native D3/A3 relabelling, roots, invariants, layout, A1 and B2/C2 dual numbering, workspace B4 fills, AR coordinates, spacing and arrow clearance');

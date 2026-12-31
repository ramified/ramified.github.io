'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const native = require('./math_workspace/sources/js/mosaic_calculator.js').__test;
const {curvePicture, calculateGraphLayout, projectPointToSegment} = native;
const fixtures = [
  ['smooth', [2], []], ['one-loop', [1], ['00']], ['bridge', [1,1], ['01']],
  ['two-loops', [0], ['00','00']], ['loop-bridge', [0,1], ['00','01']],
  ['dumbbell', [0,0], ['00','01','11']], ['theta', [0,0], ['01','10','01']],
  ['marked-loop-bridge', [0,1], ['00','01'], [1]],
  ['five', [0], [], [5]], ['split', [0,0], ['01'], [2,3]],
  ['chain', [0,0,0], ['01','12'], [2,1,2]], ['cycle', [0,0,0], ['01','12','20'], [1,1,1]],
  ['parallel', [0,0], ['01','10','01','01']], ['K4', [0,0,0,0], ['01','02','03','12','13','23']],
  ['star', [0,0,0,0,0], ['01','02','03','04'], [0,2,2,2,2]]
];
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const near = (a,b) => dist(a,b)<1e-6;
function check(graph,{arcs,nodes,marks,labels},width,height,dense) {
  assert.equal(arcs.length,graph.vertices.length);
  assert.equal(nodes.length,graph.edges.length);
  assert.equal(marks.length,graph.legs.length);
  assert.deepEqual(labels.map(l=>l.text).sort(),[...graph.legs.map(l=>l.label),...graph.vertices.filter(v=>v.genus).map(v=>String(v.genus))].sort());
  for (const p of [...arcs.flat(),...nodes,...marks,...labels]) {
    const w=p.w??(nodes.includes(p)?6.2:marks.includes(p)?4:1.2), h=p.h??w;
    assert(Math.min(p.x-w,p.y-h,width-p.x-w,height-p.y-h)>=14-1e-6,'frame '+JSON.stringify(p));
  }
  for (const arc of arcs) {
    assert(!near(arc[0],arc.at(-1)),'closed arc');
    for (const [p,q] of [[arc[0],arc[1]],[arc.at(-1),arc.at(-2)]]) {
      if (nodes.length || marks.length) assert(dist(p,q)>=25 && dist(p,q)<=(arc.length===3 ? 70 : 40),'end length');
    }
  }
  for (const [i,p] of nodes.entries()) {
    const {from,to} = graph.edges[i], visits = [];
    arcs.forEach((arc,v)=>arc.forEach((q,j)=>{
      if (!near(p,q)) return;
      assert(j>0 && j<arc.length-1,'node at end');
      const a=arc[j-1], b=arc[j+1];
      assert((a.x-p.x)*(b.x-p.x)+(a.y-p.y)*(b.y-p.y)<0,'turns back at node '+i);
      visits.push({v,t:Math.atan2(b.y-a.y,b.x-a.x)});
    }));
    assert.deepEqual(visits.map(v=>v.v),[from,to].sort(),'node '+i);
    const degrees=Math.asin(Math.abs(Math.sin(visits[0].t-visits[1].t)))*180/Math.PI;
    assert(degrees>=25,'angle '+degrees);
  }
  if (!dense) {
    // Include segment endpoints. Both visits at a node are exact samples.
    const segments=arcs.flatMap((arc,v)=>arc.slice(1).map((b,i)=>({a:arc[i],b,v})));
    for (let i=0;i<segments.length;i++) for (let j=i+1;j<segments.length;j++) {
      const {a,b,v}=segments[i], {a:c,b:d,v:u}=segments[j];
      if (u===v && j===i+1) continue;
      const x=b.x-a.x,y=b.y-a.y,s=d.x-c.x,t=d.y-c.y,det=x*t-y*s;
      if (Math.abs(det)<1e-10) {
        for (const [p,q,r] of [[a,c,d],[b,c,d],[c,a,b],[d,a,b]]) {
          assert(projectPointToSegment(p,q,r).distance>1e-6,'overlapping arcs');
        }
        continue;
      }
      const k=((c.x-a.x)*t-(c.y-a.y)*s)/det, l=((c.x-a.x)*y-(c.y-a.y)*x)/det;
      if (Math.min(k,l,1-k,1-l)<-1e-8) continue;
      const p={x:a.x+x*k,y:a.y+y*k};
      assert(nodes.some(q=>near(q,p)),'extra crossing of '+v+' and '+u+' at '+JSON.stringify(p));
    }
  }
  for (const [i,leg] of graph.legs.entries()) {
    const p=marks.find(m=>m.leg===i), arc=arcs[leg.vertex];
    assert(arc.slice(1).some((b,j)=>projectPointToSegment(p,arc[j],b).distance<1e-6));
    assert(nodes.every(q=>dist(p,q)>10.2),'mark in node');
    for (const q of marks) if (p!==q && p.vertex===q.vertex) assert(dist(p,q)>=16,'mark spacing '+dist(p,q));
  }
  for (const p of labels) for (const q of [...nodes,...marks,...labels]) {
    if (p!==q) assert(Math.abs(p.x-q.x)>=p.w+(q.w??6.2) || Math.abs(p.y-q.y)>=p.h+(q.h??6.2),'label overlap');
  }
}

function svg({arcs,nodes,marks,labels},width,height) {
  const pos=p=>'cx="'+p.x+'" cy="'+p.y+'"';
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" fill="#2f7d70">',
    '<rect width="100%" height="100%" fill="#fffdf8"/>',
    ...arcs.map(a=>'<polyline points="'+a.map(p=>p.x.toFixed(2)+','+p.y.toFixed(2)).join(' ')+'" fill="none" stroke="#2f7d70" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
    ...nodes.map(p=>'<circle '+pos(p)+' r="5" fill="#fffdf8" stroke="#2f7d70" stroke-width="2.4"/>'),
    ...marks.map(p=>'<circle '+pos(p)+' r="4"/>'),
    ...labels.map(p=>'<text x="'+p.x+'" y="'+p.y+'" font-size="'+p.size+'" font-family="Cambria Math,STIX Two Math,Times New Roman,serif" text-anchor="middle" dominant-baseline="central">'+p.text+'</text>'),
    '</svg>'
  ].join('\n');
}

const index=process.argv.indexOf('--svg'), folder=index<0?null:process.argv[index+1];
if (index>=0) fs.mkdirSync(folder,{recursive:true});
let count=0;
for (const [name,genera,pairs,counts=[]] of fixtures) {
  const vertices=genera.map((genus,index)=>({genus,index})), edges=pairs.map(([a,b])=>({from:+a,to:+b}));
  const legs=counts.flatMap((n,vertex)=>Array.from({length:n},()=>({vertex})));
  legs.forEach((l,i)=>l.label=String(i+1));
  const graph={vertices,edges,legs};
  for (const [width,height] of [[900,300],[520,240],[330,240]]) {
    for (const method of ['force','shell','spectral','kamada-kawai','moved']) {
      const layout=calculateGraphLayout(graph,width,height,method==='moved'?'force':method);
      if (method==='moved') {
        const v=layout.nodeMap.get('v0');
        v.x+=19; v.y-=13;
      }
      const id=[name,method,width].join('-'), original=structuredClone(layout.nodes);
      const picture=curvePicture(graph,layout,width,height);
      assert.deepEqual(layout.nodes,original,'Curve moved the Graph in '+id);
      if (folder) fs.writeFileSync(path.join(folder,id+'.svg'),svg(picture,width,height));
      try { check(graph,picture,width,height,['K4','parallel'].includes(name)); }
      catch (err) {err.message=id+' '+err.message; throw err;}
      if (['two-loops','loop-bridge','dumbbell'].includes(name)) {
        vertices.forEach(({index})=>{const v=layout.nodeMap.get('v'+index); v.x+=1e-9; v.y+=index ? 1e-9 : -1e-9;});
        const moved=curvePicture(graph,layout,width,height);
        const points=p=>[...p.arcs.flat(),...p.nodes,...p.labels];
        const before=points(picture),after=points(moved);
        assert(before.length===after.length && before.every((p,i)=>near(p,after[i])),'Curve jumped in '+id);
      }
      count++;
    }
  }
}

// Exercise the actual Graph drag and Curve redraw, with no browser or frame delay.
{
  const {refs,state}=native, previous=global.window, points=[], circles=[], text=[];
  const data=native.dualGraphDataFromStandardGraph({genera:[0,0],legs:[[1,3,4],[2,5,6,7]],edges:[[1,2]],decorations:{3:'2',4:'1',5:'3',6:'4',7:'5'}});
  const rect=()=>({left:0,top:0,width:520,height:240});
  const ctx={beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},setTransform(){},save(){},restore(){},clearRect(){},
    stroke(){},arc(){},fill(){},strokeText(){},fillText(){},measureText:()=>({width:8})};
  const curve={...ctx,fillRect(){points.length=circles.length=text.length=0;},
    lineTo(x,y){points.push([x,y]);},arc(x,y,r){circles.push([r,this.fillStyle]);},fillText(t){text.push(t);}};
  refs.dualGraphCanvas={style:{},getBoundingClientRect:rect,getContext:()=>ctx};
  refs.algebraicCurveCanvas={getBoundingClientRect:rect,getContext:()=>curve};
  try {
    global.window={devicePixelRatio:2};
    Object.assign(state,{showDualGraphCanvas:true,showAlgebraicCurveCanvas:true,dualGraphData:data});
    native.renderDualGraphVisualization(data);
    native.renderAlgebraicCurveVisualization(data);
    assert.equal(refs.algebraicCurveCanvas.width,1040);
    assert.deepEqual(circles,[[5,'#fffdf8'],...Array(5).fill([4,'#2f7d70'])]);
    assert.deepEqual(text,['2','1','3','4','5']);
    const before=points.slice(), {x,y}=state.dualGraphLayout.nodeMap.get('v0');
    const event=dy=>({clientX:x,clientY:y+dy,preventDefault(){}});
    native.handleDualGraphPointerDown(event(0));
    native.handleDualGraphPointerMove(event(25));
    assert(points.length && JSON.stringify(points)!==JSON.stringify(before),'drag must change Curve immediately');
    native.handleDualGraphPointerUp(event(25));
  } finally { global.window=previous; }
}
console.log('Curve picture tests passed for '+count+' pictures.');

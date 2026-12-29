(function(root){
  'use strict';
  const name=a=>a.plainName||a.name;
  const degree=d=>d.points.reduce((sum,p)=>sum+p.coefficient,0);
  function normalize({edges,genera,lengths,base,points=[]}){
    return {base:Number.isSafeInteger(base)&&base>=0&&base<genera.length?base:0,
      lengths:edges.map((_,i)=>{
        const x=lengths?.[i]??1;
        if(!Number.isFinite(x)||x<=0)throw new Error('Use positive edge lengths.');
        return x;
      }),
      points:points.filter(p=>!(Number.isSafeInteger(p.edge)&&p.edge>=edges.length)).map(({coefficient,edge,at})=>{
        if(!Number.isSafeInteger(coefficient)||!coefficient)throw new Error('Use a nonzero integer coefficient.');
        if(!Number.isSafeInteger(edge)||edge<0||!Number.isFinite(at)||at<0||at>1)throw new Error('Choose a position on an edge.');
        return {edge,at,coefficient};
      })};
  }
  function metric(graph){
    const {lengths,base}=normalize(graph);
    const owner=new Map(),adj=graph.genera.map(()=>[]);
    graph.legs.forEach((row,v)=>row.forEach(h=>owner.set(h,v)));
    const edges=graph.edges.map((pair,e)=>{
      const [u,v]=pair.map(h=>owner.get(h));
      adj[u].push([v,e,1]);adj[v].push([u,e,-1]);return [u,v];
    });
    const order=[base],tree=new Set(),parent=[];
    for(const u of order)for(const [v,e,sign] of adj[u])if(v!==base&&!parent[v]){
      tree.add(e);order.push(v);parent[v]={u,e,sign};
    }
    if(order.length!==adj.length)throw new Error('The graph must be connected.');
    const rank=edges.length-tree.size,genus=graph.genera.reduce((a,b)=>a+b,rank);
    return {edges,base,lengths,rank,genus,tree,order,parent};
  }
  function source(asset,assets){
    const graph=assets.find(a=>a.kind==='dual-graph'&&a.kind+':'+a.id===asset.data.graph);
    return graph?{graph,rank:graph.data.edges.length-graph.data.genera.length+1}:{};
  }
  function issues(asset,assets){
    const {graph,rank}=source(asset,assets);
    if(!graph)return [];
    try{metric(graph.data);}catch(error){return [error.message];}
    return rank<2||rank>8?[name(asset)+' needs 2 to 8 independent loops; '+name(graph)+' has '+rank+'.']:[];
  }
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]);
  function jacobian(graph){
    const {edges,base,lengths,tree,order,parent,rank,genus}=metric(graph);
    const cycles=[];
    // Close u -> v by the difference of the two rooted paths.
    edges.forEach(([u,v],e)=>{
      if(tree.has(e))return;
      const row=edges.map(()=>0);row[e]=1;
      for(const [start,s] of [[u,1],[v,-1]])for(let w=start;w!==base;w=parent[w].u)row[parent[w].e]+=s*parent[w].sign;
      cycles.push(row);
    });
    const gram=cycles.map(c=>cycles.map(d=>lengths.reduce((sum,l,e)=>sum+l*c[e]*d[e],0)));
    const A=gram.map(row=>row.map(()=>0));
    for(let i=0;i<rank;i++)for(let j=0;j<=i;j++){
      const x=gram[i][j]-dot(A[i],A[j]);
      A[i][j]=i===j?Math.sqrt(x):x/A[j][j];
    }
    const basisRows=A.map((_,j)=>A.map(row=>row[j])),bridges=[];
    const step=edges.map((_,e)=>{
      const x=A.map(()=>0);
      for(let i=0;i<rank;i++)x[i]=(lengths[e]*cycles[i][e]-dot(A[i],x))/A[i][i];
      if(x.every(v=>v===0))bridges.push(e);
      return x;
    });
    const pos=[];pos[base]=A.map(()=>0);
    for(const v of order.slice(1)){const {u,e,sign}=parent[v];pos[v]=add(pos[u],step[e],sign);}
    return {edges,rank,genus,cycles,gram,basisRows,step,pos,bridges};
  }
  function image(j,d){
    return d.points.reduce((sum,{coefficient,edge,at})=>add(sum,add(j.pos[j.edges[edge][0]],j.step[edge],at),coefficient),j.pos[0].map(()=>0));
  }
  // The closed Voronoi cell can contain several representatives on a face.
  const gap=(p,w)=>dot(w,w)/2-dot(p,w);
  function reduce(p,vectors){
    let w;
    // Large coefficients can cross many translates of the same face.
    while((w=vectors.find(v=>gap(p,v)<-1e-10*dot(v,v))))p=add(p,w,-Math.round(dot(p,w)/dot(w,w)));
    return p;
  }
  function representatives(p,vectors){
    const points=[reduce(p,vectors)];
    for(const a of points)for(const w of vectors)if(Math.abs(gap(a,w))<1e-9*dot(w,w)){
      const b=add(a,w,-1);
      if(!points.some(c=>c.every((x,i)=>Math.abs(x-b[i])<1e-8)))points.push(b);
    }
    return points;
  }
  function clipSegment(start,step,vectors){
    const parts=[];
    let p=reduce(start,vectors),remaining=1;
    while(remaining>1e-12){
      let t=remaining,face;
      for(const w of vectors){
        const speed=dot(step,w);
        if(speed<=1e-12*dot(w,w))continue;
        const hit=Math.max(0,gap(p,w)/speed);
        if(hit<t){t=hit;face=w;}
      }
      const q=add(p,step,t);
      if(t>0)parts.push([p,q]);
      if(!face)break;
      p=add(q,face,-1);remaining-=t;
    }
    return parts;
  }
  const api={normalize,metric,source,issues,jacobian,degree,image,representatives,clipSegment};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MathWorkspaceTropical=api;
}(typeof window!=='undefined'?window:globalThis));

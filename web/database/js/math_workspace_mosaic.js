(function(root){
  'use strict';
  const kinds=['mosaic-space','mosaic-diagram'];
  const clone=value=>JSON.parse(JSON.stringify(value));
  const spaceFields=['rows','cols','lattice','boundary','removedTiles','cutEdges','gluedEdges','backgroundMetric'];
  const diagramFields=['diagramType','tiles','halfEdgeDecorations','inputHoles'];
  function importNote(assets){
    const retired=['pieces','pieceSets','sokoban','lianliankan','hex','billiards'];
    return assets.some(a=>a.kind==='mosaic-diagram'&&retired.some(key=>hasContent(a.data?.[key])))
      ? 'Mosaic game pieces and settings were omitted.' : '';
  }
  // One ownership table drives both the workspace catalog and native surfaces.
  const propertyPanels=[
    {id:'mosaic-statistics',label:'Background Statistics',marker:'statistics-card',owner:'mosaic-space'},
    {id:'mosaic-diagram-statistics',label:'Diagram Statistics',marker:'statistics-card',owner:'mosaic-diagram'},
    {id:'mosaic-homology',label:'Cellular Homology',marker:'homology-card',owner:'mosaic-space',action:'loops'},
    {id:'mosaic-poincare',label:'Universal Cover',marker:'cover-card',owner:'mosaic-space',action:'billiard'},
    {id:'mosaic-metric',label:'Hyperbolic Metric (experimental)',marker:'hyperbolic-metric-debug-card',owner:'mosaic-space',canvas:true},
    {id:'mosaic-seifert',label:'Seifert Surface',marker:'seifert-surface-card',owner:'mosaic-diagram',canvas:true}
  ];
  const editTools={
    'mosaic-space':{modes:['background'],actions:['tile','boundary','glue-boundary','reverse-glue']},
    'mosaic-diagram':{modes:['draw','tiling','decoration','pick'],actions:[]}
  };
  function propertyAsset(id,asset,assets){
    return propertyPanels.find(panel=>panel.id===id)?.owner==='mosaic-space'&&asset?.kind==='mosaic-diagram'
      ?assets.find(item=>item.kind==='mosaic-space'&&item.kind+':'+item.id===asset.data.space):asset;
  }
  const pick=(source,keys)=>Object.fromEntries(keys.filter(key=>source[key]!==undefined).map(key=>[key,clone(source[key])]));
  function normalize(kind,source={}){
    if(kind==='mosaic-space'){
      const data={rows:5,cols:5,lattice:'hexagonal',boundary:'glued',removedTiles:[],cutEdges:[],gluedEdges:[],backgroundMetric:'flat',...pick(source,spaceFields)};
      if(![data.rows,data.cols].every(n=>Number.isInteger(n)&&n>=2&&n<=20))throw new Error('Mosaic dimensions must be integers from 2 to 20.');
      if(!['square','hexagonal'].includes(data.lattice)||!['grid','wrapped','glued'].includes(data.boundary))throw new Error('Unsupported Mosaic grid or boundary.');
      for(const key of ['removedTiles','cutEdges','gluedEdges'])if(!Array.isArray(data[key]))throw new Error('Invalid Mosaic '+key+'.');
      return data;
    }
    const data={space:String(source.space||''),diagramType:'link',tiles:[],halfEdgeDecorations:{},inputHoles:[],...pick(source,diagramFields)};
    if(!['link','dual'].includes(data.diagramType)||!Array.isArray(data.tiles))throw new Error('Invalid Mosaic diagram.');
    data.tiles=data.tiles.map(tile=>tile&&tile.tile==null?{...tile,tile:[]}:tile);
    for(const tile of data.tiles)if(!tile||!Number.isInteger(tile.row)||!Number.isInteger(tile.col)||tile.row<1||tile.col<1||!(Array.isArray(tile.tile)||tile.tile?.type==='vertex'&&Array.isArray(tile.tile.edges)))throw new Error('Mosaic tiles need row, column and tile data.');
    if(source.grid)data.grid=pick(source.grid,['rows','cols','lattice']);
    return data;
  }
  function withDiagramType(data,diagramType){
    if(diagramType!=='link')return {...data,diagramType};
    const tiles=data.tiles.filter(t=>t.tile.type!=='vertex').map(({row,col,tile})=>({row,col,tile}));
    return {...data,diagramType,tiles,halfEdgeDecorations:{}};
  }
  // The Modify form and the native editor share these labels.
  const messages={
    preset:['Preset','预设'], choose:['Choose a preset…','选择预设…'], closed:['Closed','闭曲面'], boundary:['With boundary','有边界曲面'],
    sphere:['Sphere','球面'], torus:['Torus','环面'], klein:['Klein bottle','克莱因瓶'], projective:['Projective plane','射影平面'],
    genus2:['Genus 2','亏格 2'], hex:['Genus 2 (hexagonal)','亏格 2（六边形）'],
    cube2:['Cube 2 × 2 × 2','立方体 2 × 2 × 2'], cube3:['Cube 3 × 3 × 3','立方体 3 × 3 × 3'],
    annulus:['Annulus','圆环'], mobius:['Möbius strip','莫比乌斯带'], hole:['Torus with a hole','带一个孔的环面'], ramified:['Ramified cover','分歧覆盖'],
    draw:['Draw a loop','画一条闭曲线'], cancel:['Cancel drawing','取消绘制'], relax:['Relax','松弛'], reset:['Reset','重置'],
    compute:['Compute H₁','计算 H₁'], computing:['Computing H₁…','正在计算 H₁…'], failed:['Could not compute H₁.','无法计算 H₁。'],
    connected:['H₁ needs a connected surface.','计算 H₁ 需要连通曲面。'], show:['Show basis','显示基'], display:['Display options','显示选项'],
    resume:['Go on from the white dot.','从白点继续画。'], cusps:['Show cusps','显示尖点'], classified:['Your loop: {value}','你的闭曲线：{value}'],
    vanished:['Your loop shrinks to a point.','你的闭曲线收缩为一点。'], zero:['Your loop: 0. It shrinks to a point.','你的闭曲线：0。它收缩为一点。'],
    motion:['Motion','球的走法'], onBoard:['Straight on the board','在棋盘上走直线'], inCover:['Straight in the cover','在复叠里走直线'],
    play:['Play','播放'], pause:['Pause','暂停'], place:['Place ball','放球'], restart:['Restart','重新开始'], recenter:['Recenter','重新居中'],
    follow:['Follow ball','跟随小球'], speed:['Speed','速度'], trail:['Trail','轨迹'], picture:['Picture','图像'],
    geodesic:['Geodesic boundary','测地边界'], conformal:['Conformal','共形'], panCover:['Universal Cover. Drag to move the view.','万有复叠。拖动可移动视图。'],
    placeHint:['Click a tile to place the ball.','点击格子放球。'], aimHint:['Click again to choose a direction.','再点击一次选择方向。'],
    hitCusp:['The ball hit a cusp. A straight line ends there.','小球撞到尖点，直线在此终止。'],
    pending:['Computing …','计算中…'], disconnected:['S is not connected.','S 不连通。'], coverError:['Could not compute the cover.','无法计算万有复叠。'],
    cover:['χ = {chi}. The universal cover is {space}.','χ = {chi}。万有复叠是{space}。'],
    interior:['χ = {chi}. The interior of the universal cover is the disc 𝔻.','χ = {chi}。万有复叠的内部是圆盘 𝔻。'],
    limit:['The ball tends to the boundary and never reaches it.','小球无限接近边界，但永远不会到达。'],
    region:['a convex region in 𝔻','𝔻 中的凸区域'], strip:['a strip in ℂ','ℂ 中的带状区域'], hemisphere:['a hemisphere','半球'],
    disc:['the disc 𝔻','圆盘 𝔻'], plane:['the plane ℂ','平面 ℂ'], coverSphere:['the sphere ℂP¹','球面 ℂP¹'],
    cusp:['Cusp of angle {angle}','角度为 {angle} 的尖点']
  };
  function tk(key,params={}){
    const zh=/^zh/i.test(root.document?.documentElement?.lang);
    return messages[key][zh?1:0].replace(/\{(\w+)\}/g,(_,name)=>params[name]);
  }

  function spacePreset(id){
    const data=normalize('mosaic-space',{lattice:'square'});
    const tile=index=>({row:Math.floor(index/data.cols)+1,col:index%data.cols+1});
    const pair=(group,a,s,b,d,reversed=false)=>data.gluedEdges.push({
      group,first:{...tile(a),dir:s},second:{...tile(b),dir:d},reversed,firstArrowReversed:false,secondArrowReversed:!reversed
    });
    if(id==='hex'){
      Object.assign(data,{lattice:'hexagonal',rows:3,cols:3});
      [[0,2,2,0],[0,3,2,5],[0,4,2,4],[0,5,5,1],[1,4,5,0],[1,5,5,5],
       [6,3,8,0],[6,2,8,1],[6,1,8,2],[3,3,7,1],[6,4,7,2]].forEach((p,i)=>pair(i,...p));
    }else if(id==='annulus'||id==='mobius'){
      Object.assign(data,{lattice:'hexagonal',rows:4});
      const flip=id==='mobius';
      for(let i=0;i<7;i++){
        const j=flip?6-i:i;
        pair(0,[0,0,5,10,10,10,15][i],[3,2,3,4][i%4],[4,9,9,9,14,19,19][j],[0,5,0,1][j%4],flip);
      }
    }else if(id==='ramified'){
      Object.assign(data,{rows:4,cols:9});
      for(let i=4;i<36;i+=9)data.removedTiles.push(tile(i));
      for(const i of [11,12,16,17]){
        data.cutEdges.push({left:tile(i),right:tile(i+9)});
        pair(i<16?1:0,i,1,i+(i<16?14:4),3);
      }
    }else if(id==='cube2'||id==='cube3'){
      const n=id==='cube2'?2:3, w=4*n, at=(r,c)=>r*w+c;
      Object.assign(data,{rows:3*n,cols:w});
      for(let i=0;i<3*n*w;i++){
        if((i<n*w||i>=2*n*w)&&(i%w<n||i%w>=2*n))data.removedTiles.push(tile(i));
      }
      const g=n===2?[6,9,13,10,15,12,14]:[0,1,2,3,4,5,6];
      for(let i=0;i<n;i++){
        pair(g[0],at(n+i,0),2,at(n+i,w-1),0);
        pair(g[1],at(n,i),3,at(i,n),2);
        pair(g[2],at(0,2*n-1-i),3,at(n,3*n+i),3);
        pair(g[3],at(n-1-i,2*n-1),0,at(n,2*n+i),3);
        pair(g[4],at(2*n-1,i),1,at(3*n-1-i,n),2);
        pair(g[5],at(2*n-1,2*n+i),1,at(2*n+i,2*n-1),0);
        pair(g[6],at(3*n-1,n+i),1,at(2*n-1,w-1-i),1);
      }
    }else{
      const flip=id==='projective', twist=flip||id==='klein';
      for(let i=0;i<5;i++){
        if(id==='sphere'){
          pair(0,5*i,2,i,3);
          pair(1,5*i+4,0,20+i,1);
        }else{
          pair(0,5*i,2,5*(twist?4-i:i)+4,0,twist);
          pair(1,i,3,20+(flip?4-i:i),1,flip);
        }
      }
      if(id==='hole'||id==='genus2')data.removedTiles.push(tile(12));
      if(id==='genus2'){pair(2,7,1,17,3);pair(3,11,0,13,2);}
    }
    return data;
  }
  // Match the actual gluings, independently of chain order, colour and export format.
  function spaceKey(data){
    const index=p=>p?.row!=null?(p.row-1)*data.cols+p.col-1:p?.index??p;
    const side=p=>index(p)+':'+p?.dir;
    return JSON.stringify([data.lattice,data.boundary,data.rows,data.cols,data.removedTiles.map(index).sort(),
      data.cutEdges.map(e=>[index(e.left??e[0]),index(e.right??e[1])].sort()).sort(),
      data.gluedEdges.map(e=>[[side(e.first??e[0]),side(e.second??e[1])].sort(),e.reversed??(e.orientation==='reversed')]).sort()]);
  }
  const spacePresets={closed:['sphere','torus','klein','projective','genus2','hex','cube2','cube3'],
    boundary:['annulus','mobius','hole','ramified']};
  const spaceIds=new Map(Object.values(spacePresets).flat().map(id=>[spaceKey(spacePreset(id)),id]));
  const spacePresetId=data=>spaceIds.get(spaceKey(data))||'';

  function presetDiagram(space,preset){
    if(space?.kind!=='mosaic-space')throw new Error('Choose an existing Mosaic space.');
    const {lattice,rows,cols,removedTiles}=space.data;
    if(lattice!=='hexagonal'||rows<5||cols<5||preset.tiles.some(t=>removedTiles.some(r=>r.row===t.row&&r.col===t.col)))
      throw new Error('This preset needs a hexagonal space of at least 5 × 5.');
    return normalize('mosaic-diagram',{space:'mosaic-space:'+space.id,grid:space.data,tiles:preset.tiles});
  }
  const hasContent=value=>Array.isArray(value)?value.length>0:value&&typeof value==='object'?Object.values(value).some(hasContent):value!=null&&value!==false&&value!=='';
  function presetId(data,presets){
    if(data.diagramType!=='link'||diagramFields.some(key=>key!=='diagramType'&&key!=='tiles'&&hasContent(data[key])))return '';
    const matches=({row,col,tile})=>data.tiles.some(t=>t.row===row&&t.col===col&&!t.decoration&&JSON.stringify(t.tile)===JSON.stringify(tile));
    return presets.find(p=>p.tiles.length===data.tiles.length&&p.tiles.every(matches))?.id||'';
  }
  function issues(asset,assets){
    if(asset.kind!=='mosaic-diagram')return [];
    const space=assets.find(a=>a.kind==='mosaic-space'&&a.kind+':'+a.id===asset.data.space);
    if(!space)return ['Choose an existing Mosaic space.'];
    const d=asset.data,s=space.data;
    if(diagramFields.filter(key=>key!=='diagramType').some(key=>hasContent(d[key]))&&d.grid&&['rows','cols','lattice'].some(key=>d.grid[key]!==s[key]))return ['The space grid changed. Diagram data is preserved; restore the grid or choose a compatible space.'];
    const outside=value=>{
      if(!value||typeof value!=='object')return false;
      if(Number.isInteger(value.row)&&Number.isInteger(value.col)&&(value.row<1||value.col<1||value.row>s.rows||value.col>s.cols||s.removedTiles.some(r=>r.row===value.row&&r.col===value.col)))return true;
      return Object.values(value).some(outside);
    };
    if(diagramFields.some(key=>outside(d[key])))return ['A diagram tile or decoration lies outside the available space. Diagram data is preserved; restore the affected tiles or choose another space.'];
    return [];
  }
  function fromPayload(kind,payload,space){
    if(kind==='mosaic-space')return normalize(kind,payload);
    const data=normalize(kind,{...payload,space,grid:payload});
    data.tiles=data.tiles.filter(t=>t.tile.length||t.tile.type==='vertex'||t.decoration).map(t=>({row:t.row,col:t.col,tile:t.tile,...(t.decoration?{decoration:t.decoration}:{})}));
    return data;
  }
  function payload(asset,assets){
    const error=issues(asset,assets);if(error.length)throw new Error(error.join(' '));
    const space=asset.kind==='mosaic-space'?asset:assets.find(a=>a.kind+':'+a.id===asset.data.space);
    return {...normalize('mosaic-diagram'),...space.data,...(asset.kind==='mosaic-diagram'?pick(asset.data,diagramFields):{})};
  }
  function reshape(data, patch){
    const next=normalize('mosaic-space',{...data,...patch});
    const {rows,cols,lattice}=next;
    if(rows===data.rows&&cols===data.cols&&lattice===data.lattice)return next;
    // Endpoints in older workspaces may carry only the old linear index.
    const remap=point=>{
      if(point==null)return;
      const i=point.index??point, row=point.row??Math.floor(i/data.cols)+1, col=point.col??i%data.cols+1;
      if(row>=1&&row<=rows&&col>=1&&col<=cols)return {...point,row,col,index:(row-1)*cols+col-1};
    };
    next.removedTiles=data.removedTiles.map(remap).filter(Boolean);
    next.cutEdges=[];
    next.gluedEdges=[];
    if(lattice!==data.lattice)return next;
    const removed=new Set(next.removedTiles.map(p=>p.index)), cuts=new Set();
    for(const edge of data.cutEdges){
      const left=remap(edge.left??edge[0]),right=remap(edge.right??edge[1]);
      if(!left||!right||removed.has(left.index)||removed.has(right.index))continue;
      next.cutEdges.push({left,right});
      cuts.add(left.index+':'+right.index);
      cuts.add(right.index+':'+left.index);
    }
    const square=lattice==='square';
    const boundary=p=>{
      if(!p||removed.has(p.index))return false;
      const shift=(p.row-1)%2;
      const offsets=square?[[0,1],[1,0],[0,-1],[-1,0]]
        :[[0,1],[1,shift],[1,shift-1],[0,-1],[-1,shift-1],[-1,shift]];
      const names=square?['E','S','W','N']:['E','SE','SW','W','NW','NE'];
      const offset=offsets[p.dir??names.indexOf(p.edge)];
      if(!offset)return false;
      const [dr,dc]=offset;
      const q=remap({row:p.row+dr,col:p.col+dc});
      return !q||removed.has(q.index)||cuts.has(p.index+':'+q.index);
    };
    for(const pair of data.gluedEdges){
      const first=remap(pair.first??pair[0]),second=remap(pair.second??pair[1]);
      if(boundary(first)&&boundary(second))next.gluedEdges.push({...pair,first,second});
    }
    return next;
  }

  // Page-local, shared by every projection of one space. No DOM or canvas
  // coordinates in the model.
  class SpaceSession {
    constructor(){
      this.motion='board';
      this.members=new Map();
      this.listeners=new Set();
      this.jobs=new Set();
      this.history=[];
      this.loops={};
    }
    update(data){
      const {backgroundMetric,...surface}=data;
      const key=JSON.stringify(surface);
      if(this.surface===key)return;
      this.surface=key;
      this.cover={picture:'geodesic',follow:true,pan:{x:0,y:0},pending:[]};
      this.jobs.clear();
      this.ball=null;
      this.placing=false;
      this.resetLoops();
      if(!data.gluedEdges.length)this.history=this.history.filter(action=>action!=='reverse-glue');
    }
    resetLoops(){
      this.jobs.delete(this.loops.animation);
      this.loops={surface:null,basis:[],drawn:null,drawing:false,drag:null,hover:null,
        showCusps:false,selected:null,cusp:null,animation:null,analysis:null,show:true,relaxed:false,computing:false,error:false};
    }
    get action(){return this.history.at(-1)||'tile';}
    has(action){return [...this.members.values()].includes(action);}
    choose(action,{placing=false}={}){
      if(!this.has(action)&&!editTools['mosaic-space'].actions.includes(action))return;
      this.history=this.has(action)?this.history.filter(item=>item!==action):[];
      this.history.push(action);
      this.placing=placing;
      this.emit('action');
    }
    open(id,action){
      this.members.set(id,action);
      this.choose(action);
    }
    close(id){
      const action=this.members.get(id);
      if(!this.members.delete(id))return;
      if(!this.has(action))this.history=this.history.filter(item=>item!==action);
      if(this.action!=='billiard')this.placing=false;
      this.emit('action');
    }
    emit(change,source){
      for(const listener of this.listeners)if(listener!==source)listener(change);
    }
    // Animation belongs to the page. A parked editor suspends its own RAF.
    schedule(job){
      this.jobs.add(job);
      if(this.frame!=null)return;
      this.frame=root.requestAnimationFrame(time=>{
        this.frame=null;
        const jobs=[...this.jobs];
        this.jobs.clear();
        for(const step of jobs)step(time);
      });
    }
    // Restoring panels replaces the native editors, even on the same page.
    // Retain the unsaved curves only for the same asset and surface.
    dispose(){
      if(this.frame!=null)root.cancelAnimationFrame(this.frame);
      this.frame=null;
      this.motion='board';
      this.ball=null;
      this.placing=false;
      if(this.cover){this.cover.ball=this.cover.saved=null;this.cover.pending=[];}
      this.members.clear();
      // Reopening the properties reconstructs the temporary actions over this tool.
      this.history=this.history.filter(action=>editTools['mosaic-space'].actions.includes(action));
      if(this.loops.drag?.curve)this.loops.drag.curve.held=-1;
      this.loops.animation=this.loops.drag=this.loops.hover=null;
      this.jobs.clear();
      this.listeners.clear();
    }
  }
  const api={tk,spacePresets,spacePreset,spacePresetId,reshape,SpaceSession,kinds,propertyPanels,editTools,propertyAsset,normalize,withDiagramType,presetDiagram,presetId,issues,fromPayload,payload,importNote};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.MathWorkspaceMosaic=api;
})(typeof window!=='undefined'?window:globalThis);

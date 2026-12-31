'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const {sceneBrowser}=require('./math_workspace_tutorial_scene_ui');
const review=path.join(__dirname,'../implement_plan/ui_review_screens/2026-12-30-stable-curves');
const sizes=process.argv.slice(2);
if(!sizes.length)sizes.push('1400x900','1140x480','820x1180','390x740');

sceneBrowser('dual-graph',review,async({read,navigate,viewport,point,press,click,key,screenshot})=>{
  for(const size of sizes){
    const [w,h]=size.split('x').map(Number),start=Date.now();
    await viewport(w,h,w<=820);await navigate();
    const G=await read(async()=>{
      await MathWorkspaceLoader.ensure(['mosaic','knot','link']);
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;
      window.graphs=()=>api.localAssetSnapshot().assets.filter(a=>a.kind==='dual-graph');
      window.asset=k=>graphs().find(a=>api.assetKey(a)===k);
      window.rootKey=api.assetKey(api.createObjectAsset('dual-graph'));
      window.form=panels.open('dual-graph-input',rootKey,'side');
      window.pick=(box,v)=>{box.value=String(v);if(box.value!==String(v))throw Error('Missing '+v);box.dispatchEvent(new Event('change',{bubbles:true}));};
      window.control=s=>form.controls.querySelector('[data-topology-'+s+']');
      window.fold=control('definition').closest('details');
      return rootKey;
    });
    const set=(s,v)=>read((s,v)=>pick(control('preset'+s),v),s,v);
    const formState=()=>read(()=>[control('preset').selectedOptions[0].text,+control('preset-g').value,+control('preset-n').value,
      asset(rootKey).data.genera[0],asset(rootKey).data.legs[0].length,form.message.textContent,form.message.dataset.state||'']);
    const hint='Choose more marked points: 2g − 2 + n must be positive.';
    assert.deepEqual(await formState(),['Smooth curve',2,0,2,0,'','']);
    assert(await read(()=>!fold.open&&fold.contains(control('apply'))&&fold.contains(control('reset'))&&control('load-preset').hidden));
    await set('-g',0);assert.deepEqual(await formState(),['Smooth curve',0,0,2,0,hint,'']);
    await set('-n',5);assert.deepEqual(await formState(),['Smooth curve',0,5,0,5,'','']);
    await set('-n',0);assert.deepEqual(await formState(),['Smooth curve',0,0,0,5,hint,'']);
    await set('-g',2);assert.deepEqual(await formState(),['Smooth curve',2,0,2,0,'','']);
    await click('[data-panel-type="dual-graph-input"] details summary',true);
    await read(()=>{control('definition').focus();control('definition').select();});
    await key('x','KeyX',88,0,'x');
    assert(await read(()=>{panels.refresh();return fold.open&&control('definition').value==='x';}));
    await click('[data-topology-reset]',true);
    await set('',1);
    assert(await read(()=>!control('load-preset').hidden&&control('preset-g').closest('[hidden]')!==null));
    await click('[data-topology-load-preset]',true);
    assert(await read(()=>fold.open&&!form.message.textContent&&MathWorkspaceTopology.graphInfo(asset(rootKey).data).stable));
    await read(()=>{
      api.updateObjectAsset(asset(rootKey),{data:MathWorkspaceTopology.moduliPreset(2,0)});
      panels.move(form,'hidden');
      window.view=k=>panels.find('dual-graph-view','',{asset:k});
      panels.open('dual-graph-view',rootKey,'main');
      window.info=panels.open('dual-graph-info',rootKey,'side');
      window.boundary=panels.open('dual-graph-divisors',rootKey,'side');
      window.box=boundary.references.querySelector('[data-object-reference="asset"]');
      window.grid=boundary.propertyRenderer.editor.inspectorShadow;
      window.outputKey='property:'+boundary.computation.id;
      window.exporter=document.querySelector('#workspace-io-exporter');
      window.offered=()=>[...exporter.options].some(o=>o.value===outputKey);
      window.records=()=>{
        const result=JSON.parse(panels.exportText(outputKey));
        return result.divisors?result.divisors.map(r=>({...r,decorations:result.decorations})):result;
      };
      window.editor=k=>view(k).propertyRenderer.editor;
      window.modes=k=>[...editor(k).shadow.querySelectorAll('[data-dual-graph-view][aria-pressed=true]')].map(b=>b.textContent);
      sceneProbe.find=s=>s.startsWith('[data-degeneration-')?grid.querySelector(s):editor(box.value).shadow.querySelector(s);
      window.action=()=>grid.querySelector('[data-degeneration-add]');
      window.choice=()=>[box.value,graphs().length,[...grid.querySelectorAll('[data-degeneration-index][aria-pressed=true]')].map(t=>+t.dataset.degenerationIndex),action()?.disabled,action()?.textContent];
    });
    assert(await read(()=>offered()&&!grid.querySelector('#compute-degenerations,#export-degenerations,#emphasize-degenerations')&&
      ['initial-layout','force'].every(id=>grid.querySelector('#dual-graph-degeneration-'+id).closest('details:not([open])'))));
    await click('[data-dual-graph-view="rs"]',true);
    assert.deepEqual(await read(()=>modes(rootKey)),['Graph','Surface']);
    assert.deepEqual(await read(()=>[...editor(rootKey).shadow.querySelectorAll('[data-dual-graph-view]')].map(b=>b.textContent)),['Graph','Surface','Curve']);
    const back=k=>read(k=>pick(box,k),k);
    const check=async(dim,...expected)=>{
      const [status,captions,values]=await read(()=>{
        const tiles=[...grid.querySelectorAll('[data-degeneration-index]')];
        if(tiles.some(t=>!t.getAttribute('aria-label')||t.getAttribute('aria-pressed')!=='false'))throw Error('Tile label or stale choice');
        if(tiles.length?!action()?.disabled:action())throw Error('Expected disabled Add only when there are tiles');
        return [grid.querySelector('#dual-graph-degenerations-status').textContent,tiles.map(t=>[t.textContent,t.title]),records().map(r=>r.multiplicity)];
      });
      const n=expected.length;
      assert.equal(status,n?n+' graph'+(n===1?'':'s')+' of dimension '+dim:'Dimension 0: no further degeneration.');
      assert.deepEqual(values.slice().sort(),expected.sort());
      const name=await read(()=>asset(box.value).plainName);
      assert.deepEqual(captions,values.map(m=>m>1?['×'+m,m+' edges contract to '+name+': its closure has '+m+' branches here.']:['','']));
      return values;
    };
    const tile=i=>'[data-degeneration-index="'+i+'"]';
    const open=async(index,{existing,double=false}={})=>{
      const [before,count]=await read(()=>choice());
      const at=await point(tile(index),.5,.5,true);
      await press(at);
      const [source,total,selected,disabled,label]=await read(()=>{
        const tile=grid.querySelector('[data-degeneration-index][aria-pressed=true]'),canvas=tile.querySelector('canvas');
        const pixels=Math.round(canvas.getBoundingClientRect().width*devicePixelRatio);
        if(tile.getBoundingClientRect().width>240||!pixels||canvas.width!==pixels||canvas.height!==pixels)throw Error('Tile size or resolution');
        return choice();
      });
      assert.deepEqual([source,total,selected,disabled],[before,count,[index],false]);
      if(double)await press(at,'left',2);
      else await click('[data-degeneration-add]',true);
      const [k,settings,ok]=await read(before=>{
        const k=box.value,d=asset(k).data,tabs=[...document.querySelectorAll('[data-canvas-tab]')].map(t=>t.dataset.canvasTab);
        return [k,modes(k),!d.source&&!d.metric&&d.dual&&info.computation.refs.asset===rootKey&&
          tabs.indexOf(view(k).id)===tabs.indexOf(view(before).id)+1&&k===boundary.computation.refs.asset&&
          !view(k).node.hidden&&document.querySelector('[data-canvas-tab].active').dataset.canvasTab===view(k).id];
      },before);
      assert.notEqual(k,before);assert(ok);assert.deepEqual(settings,['Graph','Surface']);
      if(existing)assert.equal(k,existing);
      assert.equal(await read(()=>graphs().length),count+(existing?0:1));
      assert.equal(label,(existing?'Open ':'Add as ')+await read(()=>asset(box.value).plainName));
      return k;
    };
    await check(2,1,1);
    assert.deepEqual(await read(()=>choice()),[G,1,[],true,'Add as G₂']);
    if(w>820){
      await read(s=>grid.querySelector(s).focus(),tile(0));await key('Enter','Enter',13,0,'\r');
      assert.deepEqual(await read(()=>choice()),[G,1,[0],false,'Add as G₂']);
      await read(s=>grid.querySelector(s).focus(),tile(1));await key(' ','Space',32,0,' ');
    }else await click(tile(1),true);
    assert.deepEqual(await read(()=>choice()),[G,1,[1],false,'Add as G₂']);
    await screenshot(size+'-smooth');
    const loop=await open(0);
    assert.equal(await read(()=>asset(box.value).name),'G_{2}');
    const twice=await open((await check(1,2,1)).indexOf(2),{double:w>820});
    const ends=await check(0,3,1);
    assert.equal(await read(()=>{pick(exporter,outputKey);return JSON.parse(document.querySelector('#workspace-io-output').value).find(r=>r.multiplicity===3).multiplicity;}),3);
    await open(ends.indexOf(3));await check(0);await screenshot(size+'-theta');
    await back(twice);const dumbbell=await open(ends.indexOf(1));await check(0);await screenshot(size+'-dumbbell');
    await back(loop);const tail=await open(1);await check(0,2);
    await open(0,{existing:dumbbell});
    await back(G);await click(tile(0),true);
    assert.deepEqual(await read(()=>choice()),[G,6,[0],false,'Open G₂']);
    await read(k=>{api.updateObjectAsset(asset(k),{name:'H'});},loop);
    assert.deepEqual(await read(()=>choice()),[G,6,[0],false,'Open H']);
    await open(1);await check(1,1);
    assert.equal(await read(()=>asset(box.value).plainName),'G₂','reuse the name freed by the rename');
    await open(0,{existing:tail});assert.equal(await read(()=>graphs().length),7);

    await back(G);
    await read(()=>{
      panels.open('dual-graph-view',rootKey,'main');
      window.replaceGraph=data=>api.updateObjectAsset(asset(rootKey),{data});
      window.smooth=(g,n)=>replaceGraph(MathWorkspaceTopology.moduliPreset(g,n));
      window.unpack=({graph,decorations})=>{
        const [genera,legs,edges]=JSON.parse('['+graph.slice(graph.indexOf('[')).replace(/\] \[/g,'],[').replaceAll('(','[').replaceAll(')',']')+']');
        return {genera,legs,edges,decorations};
      };
      window.pairs=()=>records().map(r=>unpack(r).legs.map(row=>row.filter(i=>i<=5).sort().join('')).filter(s=>s.length===2).sort().join('|'));
      smooth(0,5);
    });
    await check(1,...Array(10).fill(1));await screenshot(size+'-five');
    const splits=await read(()=>pairs());
    assert.equal(new Set(splits).size,10);
    await read(()=>pick(editor(rootKey).shadow.querySelector('#dual-graph-layout-method'),'shell'));
    await open(splits.indexOf('12'));await check(0,1,1,1);
    assert.equal(await read(()=>editor(box.value).shadow.querySelector('#dual-graph-layout-method').value),'shell');
    const marked=await open(await read(()=>pairs().indexOf('12|45')));await check(0);
    assert.deepEqual(await read(()=>asset(box.value).data.decorations),{1:'1',2:'2',3:'3',4:'4',5:'5'});
    await screenshot(size+'-marked-end');
    await back(G);await open(splits.indexOf('45'));await check(0,1,1,1);
    await open(await read(()=>pairs().indexOf('12|45')),{existing:marked});
    await back(G);
    await read(()=>{
      panels.open('dual-graph-view',rootKey,'main');
      pick(editor(rootKey).shadow.querySelector('#dual-graph-layout-method'),'force');
      replaceGraph({genera:[0],legs:[[]]});
    });
    assert.equal(await read(()=>grid.querySelector('#dual-graph-degenerations-status').textContent),'This graph is not stable.');
    assert.equal(await read(()=>action()),null);
    // Traverse every branch through the panel's own JSON, reusing one display for the geometry sweep.
    await read(()=>{
      const side=([x,y],[u,v],[p,q])=>(u-x)*(q-y)-(v-y)*(p-x);
      function visit(data){
        replaceGraph(data);
        const paths=editor(rootKey).objectIO('graph-geometry').edges;
        if(paths.length!==data.edges.length)throw Error('Stale paths');
        for(let i=0;i<paths.length;i++)for(let j=0;j<=i;j++)
          for(let u=1;u<paths[i].length;u++)for(let v=1;v<(j===i?u-1:paths[j].length);v++){
            const a=paths[i][u-1],b=paths[i][u],c=paths[j][v-1],d=paths[j][v];
            if(side(a,b,c)*side(a,b,d)<-1e-14&&side(c,d,a)*side(c,d,b)<-1e-14)throw Error('Crossing '+JSON.stringify(data));
          }
        for(const record of records())visit(unpack(record));
      }
      for(const [g,n] of [[2,0],[1,2],[2,1],[1,3]])visit(MathWorkspaceTopology.moduliPreset(g,n));
    });
    await read(()=>smooth(3,6));await screenshot(size+'-six');
    const ms=await read(()=>{const t=performance.now();smooth(12,6);grid.querySelector('canvas').getBoundingClientRect();return performance.now()-t;});
    assert.equal(await read(()=>records().length),410);
    assert.equal(await read(()=>{panels.move(boundary,'hidden');return offered();}),false);
    console.log(size,'g=12 n=6',ms.toFixed(1)+'ms','total',Date.now()-start+'ms');
  }
}).catch(error=>{console.error(error);process.exitCode=1;});

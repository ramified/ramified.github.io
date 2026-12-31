'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate}=require('./math_workspace_drag_regression_test.js');
async function run(){const server=await startServer();let session;
  try{
    session=await launchBrowser('http://127.0.0.1:'+server.address().port+'/math_workspace.html?designLab=1');const {client}=session;
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),20000);
    await read(()=>MathWorkspaceLoader.ensure(['mosaic']));
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;window.key=a=>a.kind+':'+a.id;window.get=a=>api.localAssetSnapshot().assets.find(b=>key(a)===key(b));
      window.k=api.createObjectAsset('knot');window.g=api.createObjectAsset('dual-graph');window.ki=panels.open('knot-input',key(k),'side');window.gi=panels.open('dual-graph-input',key(g),'side');
      window.choose=(panel,id)=>{const index=MathWorkspaceTopology.presets[get(panel===ki?k:g).kind].findIndex(p=>p.id===id),select=panel.controls.querySelector('[data-topology-preset]');if(index<0)throw new Error('Missing preset '+id);select.value=String(index);select.dispatchEvent(new Event('change',{bubbles:true}));};
    });
    assert.deepEqual(await read(()=>MathWorkspaceAssetIcons.topologyPreview()),{knot:'trefoil-rounded','dual-graph':'weighted-loop-label'});
    const graphs=await read(()=>{
      const icons=MathWorkspaceAssetIcons,type=()=>icons.renderType('dual-graph').innerHTML;
      const symbol=type(),asset={...g},draw=data=>{asset.data=data;return icons.render(asset).innerHTML;};
      const pictures=[
        draw({genera:[2],legs:[[]],edges:[]}),
        draw({genera:[1],legs:[[1,2,3]],edges:[[1,2]]}),
        draw({genera:[0,0],legs:[[1,3,5],[2,4,6]],edges:[[1,2],[4,3],[5,6]]}),
        draw({genera:[0,0],legs:[[1,2,3],[4,5,6]],edges:[[1,2],[3,4],[5,6]]})
      ];
      return {pictures,symbol,unchanged:type()===symbol,large:[
        draw({genera:Array(9).fill(0),legs:Array(9).fill([]),edges:[]}),
        draw({genera:[0],legs:[Array.from({length:13},(_,i)=>i)],edges:[]})
      ]};
    });
    assert.equal(new Set(graphs.pictures).size,4);
    assert(graphs.pictures.every(svg=>svg.includes('data-topology-shape="graph"')));
    assert.match(graphs.pictures[0],/>2<\/text>/);
    assert(graphs.unchanged && !graphs.symbol.includes('<text'));
    assert.match(graphs.symbol,/data-topology-shape="weighted-loop-label"/);
    assert.deepEqual(graphs.large,[graphs.symbol,graphs.symbol]);
    assert.deepEqual(await read(()=>[...gi.controls.querySelector('[data-topology-preset]').options].filter(option=>option.value!=='').map(option=>option.textContent)),['Smooth curve','Random stable curve'],'graph preset menu retains only the two general generators');
    assert.deepEqual(await read(()=>{
      const type=gi.controls.querySelector('select[aria-label="Type"]'),preset=gi.controls.querySelector('[data-topology-preset]');
      const chooseType=value=>{type.value=value;type.dispatchEvent(new Event('change',{bubbles:true}));};
      chooseType('metric');
      const result=[...preset.options].slice(1).map(option=>{
        preset.value=option.value;preset.dispatchEvent(new Event('change',{bubbles:true}));
        const {metric,genera,edges}=get(g).data;
        return [option.textContent,metric,genera.length,edges.length];
      });
      chooseType('dual');
      return result;
    }),[['Theta graph',true,2,3],['Cycle',true,3,3],['Dumbbell',true,2,3],['K₄',true,4,6]]);
    const expected={'hopf-link':[2,2],'solomon-link':[4,2],'whitehead-link':[5,2],trefoil:[3,1],'figure-eight':[4,1]};
    for(const [id,[crossings,components]]of Object.entries(expected)){
      await read(id=>choose(ki,id),id);assert.equal(await read(()=>get(k).data.pd.length),crossings);assert.equal(await read(()=>MathWorkspaceTopology.knotInfo(get(k).data).componentCount),components);assert.equal(await read(()=>get(k).data.source),'');
    }
    await read(()=>choose(gi,'moduli'));
    const before=await read(()=>JSON.stringify(get(g).data));
    await read(()=>{const c=gi.controls;c.querySelector('[data-topology-preset-g]').value='0';c.querySelector('[data-topology-preset-n]').value='2';c.querySelector('[data-topology-preset-n]').dispatchEvent(new Event('change'));});assert.equal(await read(()=>JSON.stringify(get(g).data)),before);assert.match(await read(()=>gi.message.textContent),/2g − 2/);
    await read(()=>{const c=gi.controls;c.querySelector('[data-topology-preset-g]').value='2';c.querySelector('[data-topology-preset-n]').value='5';c.querySelector('[data-topology-preset-g]').dispatchEvent(new Event('change'));});assert.deepEqual(await read(()=>[get(g).data.genera,get(g).data.legs]),[[2],[[1,2,3,4,5]]]);
    assert.deepEqual(await read(()=>{
      const svg=document.querySelector('[data-asset-key="'+key(g)+'"] .workspace-asset-icon svg');
      return [svg.querySelector('text')?.textContent,svg.querySelectorAll('path').length];
    }),['2',5],'the tile follows preset edits');
    for(let i=0;i<12;i++){
      await read(()=>choose(gi,'random-stable-curve'));
      await read(()=>gi.controls.querySelector('[data-topology-load-preset]').click());assert.equal(await read(()=>gi.message.textContent),'','random generation must succeed, not retain an older valid graph');assert.equal(await read(()=>MathWorkspaceTopology.graphInfo(get(g).data).stable),true);assert.equal(await read(()=>MathWorkspaceTopology.graphInfo(get(g).data).components),1);
    }
    await read(()=>{window.generated=JSON.stringify(get(g).data);panels.refresh();});assert.equal(await read(()=>JSON.stringify(get(g).data)),await read(()=>generated),'refresh does not regenerate a random preset');assert.deepEqual(await read(()=>get(g).dependencies),[]);
    await read(()=>{window.saved=panels.exportText('workspace');panels.importText('workspace',saved);});assert.equal(await read(()=>JSON.stringify(get(g).data)),await read(()=>generated),'random result survives backup restore');
    console.log('PASS knot presets, stable graph parameters, random generation and backup');
  }finally{if(session){session.client.close();await stopBrowser(session.browser,session.profile);}await new Promise(resolve=>server.close(resolve));}
}
if(require.main===module)run().catch(error=>{console.error(error.stack||error);process.exitCode=1;});

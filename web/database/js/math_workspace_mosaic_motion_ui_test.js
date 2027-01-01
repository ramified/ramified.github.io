'use strict';
const assert = require('node:assert/strict');
const {startServer, launchBrowser, stopBrowser, waitFor, evaluate, delay} = require('./math_workspace_drag_regression_test.js');

async function run() {
  const server = await startServer();
  let session;
  try {
    session = await launchBrowser('http://127.0.0.1:' + server.address().port + '/math_workspace.html');
    const {client} = session;
    await client.send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:1,mobile:false});
    const read = (fn,...args) => evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),15000);
    await read(async()=>{
      await MathWorkspaceLoader.ensure(['mosaic']);
      window.api = MathWorkspaceAssetsTest;
      window.panels = MathWorkspaceObjectPanels;
      window.space = api.createObjectAsset('mosaic-space',{data:{lattice:'square'}});
      window.key = 'mosaic-space:'+space.id;
      window.data = ()=>api.localAssetSnapshot().assets.find(a=>a.id===space.id&&a.kind===space.kind).data;
      window.panel=panels.open('mosaic-view',key,'main');
      window.editor=panel.propertyRenderer.editor;
      window.board=editor.environment.window.MosaicCalculator.__test;
      window.control=id=>editor.environment.document.getElementById(id);
      window.openTools=type=>{
        const tools=panels.open(type,key,'main');
        const native=tools.propertyRenderer.editor;
        if(tools.location!=='side'||native.environment.document.getElementById('mosaic-canvas'))throw Error('Duplicate board in '+type);
        if(type==='mosaic-poincare'){window.coverPanel=tools;window.coverEditor=native;}
        window.tool=id=>native.environment.document.getElementById(id);
        window.motion=native.environment.window.MosaicCalculator.__test;
      };
    });
    // Check layout before the first interaction, including any clipping
    // inside either native shadow root. No scrolling to reveal the controls.
    const checkLayout = async ids=>{
      await delay(300); // The canvas follows a layout change a few frames later.
      const layout=await read(async ids=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const bounds=panel.body.getBoundingClientRect();
        const inside=el=>{
          const r=el.getBoundingClientRect();
          if(r.width<=0||r.height<=0||r.top<0||r.bottom>innerHeight+1||r.left<0||r.right>innerWidth+1)return false;
          for(let p=el.parentElement||el.getRootNode().host;p;p=p.parentElement||p.getRootNode().host){
            const b=p.getBoundingClientRect(),css=getComputedStyle(p);
            if(css.overflowY!=='visible'&&(r.top<b.top-1||r.bottom>b.bottom+1))return false;
            if(css.overflowX!=='visible'&&(r.left<b.left-1||r.right>b.right+1))return false;
            if(p===panel.body)break;
          }
          return r.top>=bounds.top-1&&r.bottom<=bounds.bottom+1&&r.left>=bounds.left-1&&r.right<=bounds.right+1;
        };
        const canvas=control('mosaic-canvas').getBoundingClientRect();
        return {width:panel.node.clientWidth,scroll:panel.body.scrollHeight-panel.body.clientHeight,
          hidden:['mosaic-canvas',...ids].filter(id=>!inside(control(id))),
          below:ids.every(id=>control(id).getBoundingClientRect().top>=canvas.bottom-1)};
      },ids);
      assert(layout.width>250,JSON.stringify(layout));
      assert(layout.scroll<=1,JSON.stringify(layout));
      assert.deepEqual(layout.hidden,[]);
      assert(layout.below,JSON.stringify(layout));
    };
    const click = async(index,dx=0,dy=0)=>{
      const point = await read(async(i,x,y)=>{
        const canvas=control('mosaic-canvas');
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const r=canvas.getBoundingClientRect(),g=editor.objectIO('mosaic-geometry');
        return {x:r.left+r.width*(g.cells[i][0]+x*g.radius),y:r.top+r.height*(g.cells[i][1]+y*g.radius)};
      },index,dx,dy);
      for(const type of ['mousePressed','mouseReleased'])
        await client.send('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...point});
    };
    const action = value=>read(value=>{
      const select=control('background-action');
      select.value=value;
      select.dispatchEvent(new Event('change',{bubbles:true}));
    },value);
    const press = id=>read(id=>{
      const b=id==='background-begin-second-chain'?control(id):tool(id);
      if(!b||b.disabled||!b.checkVisibility())throw Error('Unavailable control '+id);
      b.click();
    },id);
    const finish = ()=>press('background-begin-second-chain');
    const count = n=>waitFor(()=>read(n=>data().gluedEdges.length===n,n),3000,'glued pairs '+n);
    await action('glue-boundary');
    const rows=['background-action','background-multi-edges','background-begin-second-chain','background-chain-length','background-chain-reversed'];
    await checkLayout(rows);
    await read(()=>document.querySelector('#workspace-split-view').click());
    await checkLayout(rows);
    await read(()=>document.querySelector('#workspace-split-view').click());
    for(const i of [20,15,10,5,0])await click(i,-.96);
    await finish();await click(4,.96);await finish();await count(5);
    await click(0,0,-.96);await finish();await click(24,0,.96);await finish();await count(10);
    await action('tile');await click(12);
    await waitFor(()=>read(()=>data().removedTiles.length===1));
    await action('glue-boundary');
    await click(7,0,.96);await finish();await click(17,0,-.96);await finish();await count(11);
    await click(11,.96);await finish();await click(13,-.96);await finish();await count(12);
    assert.deepEqual(await read(()=>{
      const {genus,eulerCharacteristic,cusps}=board.analyzeBackgroundSpace();
      return [genus,eulerCharacteristic,cusps];
    }),[2,-2,1]);

    await read(()=>{window.genusTwo=structuredClone(data());openTools('mosaic-poincare');});
    assert(await read(()=>tool('cover-motion').value==='board' && ['follow','speed','trail'].every(id=>tool('cover-'+id).closest('details'))));
    await press('cover-place');
    await click(6);await click(8,0,.45);
    assert.equal(await read(()=>board.state.hoverIndex),-1,'Placing the ball leaves no tile highlight');
    await read(()=>{
      const speed=tool('cover-speed');
      speed.value='0.16';
      speed.dispatchEvent(new Event('input',{bubbles:true}));
    });
    assert.equal(await read(()=>board.state.backgroundBilliardSpeed),0.16);
    assert(await read(()=>getComputedStyle(tool('cover-speed')).accentColor===
      getComputedStyle(tool('cover-trail')).accentColor));
    await press('cover-play');
    await waitFor(()=>read(()=>board.state.backgroundBilliard.trailPoints.length>2));
    await press('cover-play');
    await press('cover-restart');
    assert.equal(await read(()=>board.localBall().trail.length),1,'Restart clears the trail');
    await read(()=>api.updateObjectAsset(space,{data:{...data(),gluedEdges:data().gluedEdges.slice(0,-1)}}));
    assert.equal(await read(()=>board.localBall().local),null,'changing the surface resets motion');
    await read(()=>api.updateObjectAsset(space,{data:{...data(),removedTiles:[],gluedEdges:data().gluedEdges.slice(0,10)}}));
    await click(12);
    await read(()=>api.updateObjectAsset(space,{data:window.genusTwo}));
    assert.equal(await read(()=>board.localBall().local),null,'a removed tile loses its ball');
    await read(()=>api.updateObjectAsset(space,{data:{...data(),removedTiles:[],gluedEdges:data().gluedEdges.slice(0,10)}}));
    await read(()=>{
      window.torus=structuredClone(data());
      openTools('mosaic-poincare');
      window.coverState=()=>coverEditor.objectIO('mosaic-ball');
    });
    const ready=space=>waitFor(()=>read(s=>coverState().ready && coverState().space===s,space),15000,space);
    await ready('plane');
    assert(await read(()=>coverState().follow && tool('cover-picture').parentElement.hidden));
    await action('tile');await click(12);
    await ready('region');
    assert(await read(()=>tool('cover-picture').checkVisibility()));
    await press('cover-place');
    await click(11);await click(12);
    await read(()=>{
      const select=tool('cover-motion');
      select.value='cover';
      select.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await press('cover-play');
    await waitFor(()=>read(()=>coverState().playing && board.localBall().local.x>.04));
    assert(await read(()=>{
      const before=board.localBall();
      const choice=tool('cover-picture');
      choice.value='conformal';
      choice.dispatchEvent(new Event('change',{bubbles:true}));
      const after=board.localBall();
      return after.playing && after.local.x===before.local.x && after.local.y===before.local.y &&
        after.direction.x===before.direction.x && after.direction.y===before.direction.y &&
        after.trail.length===before.trail.length && !coverState().reflected;
    }),'changing Picture preserves moving ball and trail');
    await ready('disc');
    assert.equal(await read(()=>coverState().picture),'conformal');
    assert.equal(await read(()=>tool('cover-status').textContent),'χ = −1. The interior of the universal cover is the disc 𝔻.');
    await waitFor(()=>read(()=>!coverState().playing),40000,'subpixel approach to the boundary');
    assert(await read(()=>{
      const b=board.localBall(), r=control('mosaic-canvas').getBoundingClientRect();
      const gap=(1-b.local.x)*editor.objectIO('mosaic-geometry').radius*r.width;
      return !coverState().reflected && b.tileIndex===11 && gap>0 && gap<.1 &&
        tool('cover-status').textContent==='The ball tends to the boundary and never reaches it.';
    }));
    await press('cover-restart');
    assert(await read(()=>!coverState().playing && Math.abs(board.localBall().local.x)<.05));
    await press('cover-play');
    await waitFor(()=>read(()=>board.localBall().local.x>.05));
    await read(()=>{window.savedCover=coverEditor.objectIO('mosaic-checkpoint');});
    await read(()=>{panels.move(coverPanel,'hidden');openTools('mosaic-poincare');});
    assert(await read(()=>coverState().motion==='cover' && coverState().picture==='conformal' && coverState().playing));
    await read(()=>coverEditor.objectIO('mosaic-resume',savedCover));
    await waitFor(()=>read(()=>coverState().playing && board.localBall().local.x>savedCover.ball.local.x));
    assert(await read(()=>coverState().picture==='conformal' && !coverState().reflected));
    await read(async()=>{
      const saved=panels.exportText('workspace');
      const choice=tool('cover-picture');
      choice.value='geodesic';
      choice.dispatchEvent(new Event('change',{bubbles:true}));
      await panels.importText('workspace',saved);
      window.panel=panels.open('mosaic-view',key,'main');
      window.editor=panel.propertyRenderer.editor;
      window.board=editor.environment.window.MosaicCalculator.__test;
      openTools('mosaic-poincare');
    });
    await ready('disc');
    await waitFor(()=>read(()=>coverState().playing && motion.spaceView.session.cover.ball?.ray!=null),
      5000,'saved workspace resumes complete geodesic');
    await read(()=>{
      const gluedEdges=[];
      for(let i=0;i<5;i++){
        gluedEdges.push({first:{index:5*i,dir:2},second:{index:i,dir:3},group:1},
          {first:{index:5*i+4,dir:0},second:{index:20+i,dir:1},group:2});
      }
      api.updateObjectAsset(space,{data:{...torus,gluedEdges}});
    });
    await ready('sphere');
    await waitFor(()=>read(()=>{
      const c=tool('cover-canvas'), g=c.getContext('2d');
      const pixel=x=>Array.from(g.getImageData(x,x,1,1).data);
      return pixel(0).join()=== '255,253,248,255' && pixel(c.width/2).join()!==pixel(0).join();
    }),5000,'round sphere on paper');
    await read(()=>api.updateObjectAsset(space,{data:genusTwo}));
    await ready('disc');
    assert(await read(()=>tool('cover-picture').parentElement.hidden && coverState().follow));
    await press('cover-place');await click(6);
    await waitFor(()=>read(()=>{
      const c=tool('cover-canvas');
      const [r,g,b,a]=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data;
      return coverState().placed && motion.state.backgroundBilliard.tileIndex===6 && a && b>r+70;
    }),5000,'blue lifted ball');
    const arrow=()=>read(()=>{
      const canvas=tool('cover-canvas'),ctx=canvas.getContext('2d'),d=canvas.width/canvas.clientWidth;
      const r=Math.ceil(22*d),pixels=ctx.getImageData(canvas.width/2-r,canvas.height/2-r,2*r,2*r).data;
      for(let i=0;i<pixels.length;i+=4){
        if(pixels[i+2]-pixels[i]>70 && Math.hypot((i/4)%(2*r)-r,Math.floor(i/(8*r))-r)>10*d)return true;
      }
      return false;
    });
    assert(!await arrow(),'no arrow before aiming');
    await click(8,0,.45);
    assert(await read(()=>coverState().aimed && board.state.hoverIndex===-1));
    await waitFor(arrow,3000,'direction arrow on lift before Play');
    await press('cover-play');
    await waitFor(()=>read(()=>coverState().playing && board.state.backgroundBilliard.playing));
    const frames=await read(()=>new Promise(resolve=>{
      const c=tool('cover-canvas'),ctx=c.getContext('2d'),start=performance.now();
      let blank=0,total=0;
      function sample(now){
        const [r,g,b,a]=ctx.getImageData(c.width/2,c.height/2,1,1).data;
        if(!a || r===255 && g===253 && b===248)blank++;
        total++;
        if(now-start<10000)requestAnimationFrame(sample);
        else resolve({blank,total,playing:coverState().playing});
      }
      requestAnimationFrame(sample);
    }));
    assert(frames.playing && frames.total>10,JSON.stringify(frames));
    assert.equal(frames.blank,0,JSON.stringify(frames));
    await press('cover-play');
    const start=await read(async()=>{
      const c=tool('cover-canvas');
      c.scrollIntoView({block:'center'});
      await new Promise(requestAnimationFrame);
      const r=c.getBoundingClientRect();
      return {x:r.left+r.width/2,y:r.top+r.height/2};
    });
    await client.send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...start});
    await client.send('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:start.x+30,y:start.y});
    await client.send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,x:start.x+30,y:start.y});
    assert(await read(()=>!coverState().follow && coverState().pan.x>20));
    await read(()=>{window.savedCover=coverEditor.objectIO('mosaic-checkpoint');});
    await press('cover-recenter');await press('cover-restart');
    assert.equal(await read(()=>board.state.backgroundBilliard.tileIndex),6);
    await read(()=>coverEditor.objectIO('mosaic-resume',savedCover));
    assert(await read(()=>coverState().pan.x>20 && !coverState().playing));
    await read(()=>{panels.move(coverPanel,'hidden');openTools('mosaic-poincare');});
    await ready('disc');
    assert(await read(()=>coverState().placed && coverState().aimed));
    assert.equal(await read(()=>data().backgroundMetric),'flat');
    assert.equal(await read(()=>!!(window.MosaicKnotData||window.MosaicLinkData)),false);
    await client.send('Emulation.setDeviceMetricsOverride',{width:680,height:905,deviceScaleFactor:1,mobile:false});
    await waitFor(()=>read(()=>{
      const c=tool('cover-canvas').getBoundingClientRect(),b=tool('cover-play').getBoundingClientRect();
      return b.width>0 && c.width>0 && b.top>=c.bottom-1;
    }),5000,'narrow cover controls');
    await client.send('Emulation.setDeviceMetricsOverride',{width:1400,height:900,deviceScaleFactor:1,mobile:false});
    await read(()=>api.updateObjectAsset(space,{data:{...torus,gluedEdges:[],
      removedTiles:[2,7,12,17,22].map(index=>({index,row:1+Math.floor(index/5),col:3}))}}));
    await waitFor(()=>read(()=>tool('cover-canvas').hidden && tool('cover-status').textContent==='S is not connected.'));
    assert(await read(()=>tool('cover-motion').value==='board' && tool('cover-motion').options[1].disabled));
    await press('cover-place');await click(0);await click(1);
    await press('cover-play');
    await waitFor(()=>read(()=>coverState().playing && board.localBall().trail.length>2),3000,'play without a cover');
    console.log('PASS Mosaic motion, Universal Cover, both pictures, restore, wide and narrow layouts',frames);
  } finally {
    if(session){session.client.close();await stopBrowser(session.browser,session.profile);}
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

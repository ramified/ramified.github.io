'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse,delay}=require('./math_workspace_drag_regression_test');
const output=process.env.RAMIFIED_UI_SCREENSHOTS || path.join(require('node:os').tmpdir(),'ramified-light-view-screenshots');

async function run() {
  const server=await startServer();
  let session;
  try {
    const url=`http://127.0.0.1:${server.address().port}/ramified_minigames.html`;
    session=await launchBrowser(url);
    const {client}=session, errors=[];
    await client.send('Runtime.enable');
    await client.send('Page.enable');
    client.socket.addEventListener('message',event=>{
      const message=JSON.parse(String(event.data));
      if(message.method==='Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
    });
    const read=expression=>evaluate(client,expression);
    const ready=()=>waitFor(()=>read('!!window.RamifiedMinigames?.player.state().canPrepare'),15000,'ready');
    const visible=selector=>read(`!!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`);
    const click=async selector=>{
      const point=await waitFor(()=>read(`(()=>{const n=[...document.querySelectorAll(${JSON.stringify(selector)})].find(n=>n.getClientRects().length&&!n.disabled);if(!n)return null;n.scrollIntoView({block:'nearest'});const r=n.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return n.contains(document.elementFromPoint(x,y))?{x,y}:null})()`),5000,selector);
      await mouse(client,'mousePressed',point.x,point.y,1);
      await mouse(client,'mouseReleased',point.x,point.y,0);
    };
    const key=async (key,code=key)=>{
      await client.send('Input.dispatchKeyEvent',{type:'keyDown',key,code,...(key==='Enter'?{text:'\r',windowsVirtualKeyCode:13}:{})});
      await client.send('Input.dispatchKeyEvent',{type:'keyUp',key,code});
    };
    const screenshot=async name=>{
      fs.mkdirSync(output,{recursive:true});
      const {data}=await client.send('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(path.join(output,name+'.png'),Buffer.from(data,'base64'));
    };
    const start=async (mode,id)=>{
      assert(await read(`(async()=>{const p=RamifiedMinigames.player;return await p.beginSetup(${JSON.stringify(mode)},{presetId:${JSON.stringify(id)}})&&(${mode==='gomoku'?"(n=>{n.value='torus';n.dispatchEvent(new Event('change',{bubbles:true}));return true})(document.querySelector('#boundary-glue-mode'))":'true'})&&p.commitSetup(${mode==='sokoban'?JSON.stringify({sokobanLevelId:id}):'{}'})})()`));
      await ready(); await delay(120);
    };
    const open=async()=>{await read('RamifiedMinigames.player.settings()');await waitFor(()=>visible('.fullscreen-settings-dialog'),5000,'settings');await click('#fullscreen-settings-display-tab');};
    const close=async()=>{await click('#fullscreen-settings-close');await delay(120);};
    const optionValues=()=>read('[...document.querySelector("#fullscreen-wrapped-view-mode").options].map(o=>o.value)');
    const select=mode=>read(`(()=>{const n=document.querySelector('#fullscreen-wrapped-view-mode');n.value='${mode}';n.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    const view=async mode=>{await open();await select(mode);await close();};
    const light=()=>read('(()=>{const l=RamifiedMinigames.__test.getLightView();return l&&{point:l.point,camera:l.camera,placing:l.placing}})()');
    const board=()=>read('document.querySelector("#mosaic-canvas").toDataURL()');
    const moves=()=>read('RamifiedMinigames.__test.getGame().moves');
    const snapshot=()=>read('RamifiedMinigames.__test.getGame().players.map(p=>p.index)');
    const screen=(x,y)=>read(`(()=>{const g=RamifiedMinigames.__test.getGeometry(),r=document.querySelector('#mosaic-canvas').getBoundingClientRect(),c=RamifiedMinigames.__test.getLightView()?.camera||{scale:1,x:0,y:0};return{x:r.x+(g.width/2+c.x+c.scale*((g.lightOffsetX||0)+g.margin+${x}*g.size-g.width/2))*r.width/g.width,y:r.y+(g.height/2+c.y+c.scale*((g.lightOffsetY||0)+g.margin+${y}*g.size-g.height/2))*r.height/g.height}})()`);
    const playerPoint=()=>read('(()=>{const g=RamifiedMinigames.__test.getGame(),i=g.players[0].index;return{x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5}})()');
    const press=point=>mouse(client,'mousePressed',point.x,point.y,1);
    const move=point=>mouse(client,'mouseMoved',point.x,point.y,1);
    const release=point=>mouse(client,'mouseReleased',point.x,point.y,0);
    const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((p,id)=>({...p,id}))});
    const place=async point=>{const p=await screen(point.x,point.y);await press(p);await release(p);await delay(80);};
    const pointNear=(a,b)=>{assert(Math.abs(a.x-b.x)<.035);assert(Math.abs(a.y-b.y)<.035);};
    const resize=async(width,height)=>{await client.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});await delay(150);};
    const getCamera=()=>read('RamifiedMinigames.__test.getBoardViewCamera()');
    const history=()=>read('RamifiedMinigames.__test.getHistoryLengths()');
    const center=()=>read("(()=>{const r=document.querySelector('#mosaic-canvas').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()");
    const wheel=async(point,deltaY,modifiers=0)=>{
      await read("window.__wheelPrevented=null;window.addEventListener('wheel',e=>window.__wheelPrevented=e.defaultPrevented,{once:true,passive:true})");
      await client.send('Input.dispatchMouseEvent',{type:'mouseWheel',...point,deltaX:0,deltaY,modifiers});
      await waitFor(()=>read('window.__wheelPrevented!==null'),3000,'wheel event');
      return read('window.__wheelPrevented');
    };
    const resetCamera=async()=>{
      if(await visible('#fullscreen-reset-view')) await click('#fullscreen-reset-view');
      assert(!await visible('#fullscreen-reset-view'));
    };
    const cameraPoint=point=>read("(()=>{const t=RamifiedMinigames.__test,g=t.getGeometry(),r=document.querySelector('#mosaic-canvas').getBoundingClientRect(),c=t.getBoardViewCamera();return{x:g.width/2+(("+point.x+"-r.x)*g.width/r.width-g.width/2-c.x)/c.scale,y:g.height/2+(("+point.y+"-r.y)*g.height/r.height-g.height/2-c.y)/c.scale}})()");
    const hintVisible=()=>read("['#study-sokoban-move-help','#fullscreen-action-status'].some(s=>document.querySelector(s)?.textContent.includes('Hold Ctrl')&&document.querySelector(s).getClientRects().length)");
    const testWheel=async()=>{
      await resetCamera();
      const p=await center(),before=await getCamera();
      assert.equal(await wheel(p,120),false);
      assert.deepEqual(await getCamera(),before);
      assert(await hintVisible());
      await delay(1100);
      assert.equal(await wheel(p,120),false);
      await delay(1100);
      assert(await hintVisible());
      await waitFor(async()=>!await hintVisible(),3000,'zoom hint disappears');
      const anchor={x:Math.round(p.x+24),y:Math.round(p.y+18)},world=await cameraPoint(anchor);
      assert.equal(await wheel(anchor,-140,2),true);
      assert((await getCamera()).scale>before.scale);
      pointNear(await cameraPoint(anchor),world);
      assert(await visible('#fullscreen-reset-view'));
      await resetCamera();
      assert.deepEqual(await getCamera(),before);
    };
    const boardRect=()=>read("(()=>{const t=RamifiedMinigames.__test,g=t.getGeometry(),r=document.querySelector('#mosaic-canvas').getBoundingClientRect(),c=t.getBoardViewCamera()||{x:0,y:0,scale:1},x=g.width/2+c.x+c.scale*((g.lightOffsetX||0)+g.margin-g.width/2),y=g.height/2+c.y+c.scale*((g.lightOffsetY||0)+g.margin-g.height/2);return{left:r.left+x*r.width/g.width,top:r.top+y*r.height/g.height,width:g.cols*g.size*c.scale*r.width/g.width,height:g.rows*g.size*c.scale*r.height/g.height}})()");
    const assertAlignment=async ordinary=>{
      const actual=await boardRect(), dpr=await read('devicePixelRatio');
      for(const field of Object.keys(ordinary))assert(Math.abs(ordinary[field]-actual[field])*dpr<1,field+': '+ordinary[field]+' vs '+actual[field]);
      assert(await read("(()=>{const r=document.querySelector('#mosaic-canvas').getBoundingClientRect();return ['#study-sokoban-hud','#study-sokoban-controls'].every(s=>{const n=document.querySelector(s);if(!n||!n.getClientRects().length)return true;const q=n.getBoundingClientRect();return r.right<=q.left||r.left>=q.right||r.bottom<=q.top+.5||r.top>=q.bottom-.5})})()"));
    };
    const pan=async(dx,dy)=>{
      const p=await center();
      await client.send('Input.dispatchMouseEvent',{type:'mousePressed',...p,button:'middle',buttons:4,clickCount:1});
      await client.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x+dx,y:p.y+dy,button:'middle',buttons:4});
      await client.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x+dx,y:p.y+dy,button:'middle',buttons:0,clickCount:1});
    };
    const checkOverlap=async()=>{
      const b=await boardRect(),r=await read("document.querySelector('#mosaic-canvas').getBoundingClientRect().toJSON()");
      assert(Math.min(b.left+b.width,r.right)-Math.max(b.left,r.left)>=.71*Math.min(b.width,r.width)-.5);
      assert(Math.min(b.top+b.height,r.bottom)-Math.max(b.top,r.top)>=.71*Math.min(b.height,r.height)-.5);
    };
    await ready();
    await click('#player-new');
    if(await read('document.querySelector("[data-game-mode=sokoban]").hidden'))await click('#player-games-next');
    await click('[data-game-mode=sokoban]');
    await click('#player-level-1');
    await waitFor(()=>read('document.querySelector("#player-menu").hidden'),5000,'playing');
    await ready();
    await resize(1280,900);
    await start('gomoku','boundary-glue-board');
    await open();
    assert(await visible('#fullscreen-wrapped-view-row'));
    assert.deepEqual(await optionValues(),['usual','wrapped']);
    assert(!await visible('#boundary-glue-wrapped-view-row'));
    // Reproduce the previous stylesheet rule for the before capture if the
    // pre-build screenshot has not already been captured.
    if(!fs.existsSync(path.join(output,'board-view-before.png'))) {
      await read("(()=>{const s=document.createElement('style');s.id='before-style';s.textContent='.design-study #fullscreen-wrapped-view-row { display:none; }';document.head.append(s)})()");
      await screenshot('board-view-before');
      await read("document.querySelector('#before-style').remove()");
    }
    await screenshot('board-view-after');
    await select('wrapped');await close();
    await testWheel();
    await view('usual');
    await view('wrapped');
    await start('sokoban','classic-fans-glue');
    await open();
    assert.deepEqual(await optionValues(),['usual','light-distinct','light-seamless']);
    for(const locale of ['zh-CN','en']){
      await read(`SiteI18n.setLocale('${locale}')`);
      await delay(50);
      const texts=await read('[...document.querySelector("#fullscreen-wrapped-view-mode").options].map(o=>o.textContent)');
      assert.equal(texts[1],locale==='en'?'light: dim copies':'\u706f\u5149\uff1a\u533a\u5206\u526f\u672c');
    }
    await close();
    const ordinary=await board();
    await screenshot('classic-fans-glue-usual');
    await view('light-distinct');
    assert((await light()).placing,'first activation enters placement after settings closes');
    await screenshot('place-light');
    const initial=await playerPoint();
    await place(initial);
    assert.equal(await moves(),0);
    assert(!(await light()).placing);
    pointNear((await light()).point,initial);
    await screenshot('classic-fans-glue-distinct');
    // Below the board a dim copy is plain fill: no pale line at the texture edge.
    await wheel(await center(),Math.log(1/.58)/.0015,2);
    const pale=await read("(()=>{const n=document.querySelector('#mosaic-canvas'),g=RamifiedMinigames.__test.getGeometry(),c=RamifiedMinigames.__test.getLightView().camera,x=Math.round((g.width/2+c.x+c.scale*((g.lightOffsetX||0)+g.margin+3.5*g.size-g.width/2))*n.width/g.width),y=Math.round((g.height/2+c.y+c.scale*((g.lightOffsetY||0)+g.margin+6.2*g.size-g.height/2))*n.height/g.height),d=n.getContext('2d').getImageData(x,y,1,n.height-y-4).data;return Math.max(...Array.from(d).filter((_,i)=>i%4===0))})()");
    assert(pale<235,'no pale texture edge in a dim copy: '+pale);
    await resetCamera();
    await click('#fullscreen-place-light');
    const dragStart=await screen(initial.x+.1,initial.y+.1);
    const dragEnd=await screen(initial.x,initial.y);
    await press(dragStart);await move(dragEnd);await release(dragEnd);
    assert.equal(await moves(),0);assert(!(await light()).placing);
    pointNear((await light()).point,initial);
    const distinct=await board();
    await view('light-seamless');
    assert(!(await light()).placing);
    assert.notEqual(await board(),distinct);
    await screenshot('classic-fans-glue-seamless');
    const savedLight=await light(), savedHistory=await history(), savedMoves=await moves();
    await key('l','KeyL');
    assert.equal(await board(),ordinary,'light off matches ordinary pixels');
    assert(await visible('#fullscreen-toggle-light'));
    assert(!await visible('#fullscreen-place-light'));
    await screenshot('light-off');
    await key('l','KeyL');
    assert.deepEqual(await light(),savedLight);
    assert.deepEqual(await history(),savedHistory);
    assert.equal(await moves(),savedMoves);
    await screenshot('light-on');
    await testWheel();
    await view('usual');
    assert.equal(await board(),ordinary,'normal view pixels survive round trip');
    // Compare the same physical swipe in ordinary and light views.
    const swipe=async mode=>{
      const p=await playerPoint(),a=await screen(p.x,p.y);
      const valid=await read("(()=>{const e=RamifiedMinigames,g=e.__test.getGame();return Object.keys(e.DIRS).find(d=>e.moveSokobanPlayers(g,e.DIRS[d]).changed)})()");
      const delta={E:[65,0],W:[-65,0],S:[0,65],N:[0,-65]}[valid];
      const b={x:a.x+delta[0],y:a.y+delta[1]};
      if(mode==='touch'){await touch('touchStart',[a]);await touch('touchMove',[b]);await touch('touchEnd',[]);}
      else{await press(a);await move(b);await release(b);}
      await ready();
      await waitFor(async()=>await moves()===1,5000,'one swipe');
      return snapshot();
    };
    const normalResult=await swipe('mouse');
    await click('#study-sokoban-undo');await ready();
    await view('light-seamless');
    for(const input of ['mouse','touch']){
      const original=(await light()).point;
      assert.deepEqual(await swipe(input),normalResult);
      assert.deepEqual((await light()).point,original);
      await click('#study-sokoban-undo');await ready();
      assert.deepEqual((await light()).point,original);
    }
    const original=(await light()).point;
    const target=await screen(initial.x+.22,initial.y+.22);
    const cancelCases=[
      async()=>key('Escape'),
      async()=>{await read("document.querySelector('#fullscreen-place-light').focus()");await key('Enter');},
      async()=>open()
    ];
    for(const cancel of cancelCases){
      await click('#fullscreen-place-light');
      await press(target);
      await move({x:target.x+8,y:target.y+8});
      await cancel();
      await release(target);
      assert.deepEqual((await light()).point,original);
      assert(!(await light()).placing);
      if(await visible('.fullscreen-settings-dialog'))await close();
    }
    await click('#fullscreen-place-light');await press(target);
    const dir=await read("(()=>{const e=RamifiedMinigames,g=e.__test.getGame();return Object.keys(e.DIRS).find(d=>e.moveSokobanPlayers(g,e.DIRS[d]).changed)})()");
    await key({E:'ArrowRight',W:'ArrowLeft',S:'ArrowDown',N:'ArrowUp'}[dir]);await release(target);await ready();
    assert.equal(await moves(),1);assert.deepEqual((await light()).point,original);
    await click('#fullscreen-place-light');await press(target);await key('z','KeyZ');await release(target);await ready();
    assert.equal(await moves(),0);assert.deepEqual((await light()).point,original);
    await click('#fullscreen-place-light');await press(target);
    await start('sokoban','classic-fans');await release(target);
    await start('sokoban','classic-fans-glue');
    assert.deepEqual((await light()).point,original);
    await start('sokoban','classic-fans');
    await open();assert(!await visible('#fullscreen-wrapped-view-row'));await close();
    await start('gomoku','boundary-glue-board');
    await open();assert.equal(await read('document.querySelector("#fullscreen-wrapped-view-mode").value'),'wrapped');await select('usual');await close();
    await start('sokoban','cross');
    assert((await light()).placing);
    await place({x:1.5,y:1.5});
    // A portal seam in seamless mode should look like an ordinary grid edge.
    const edgeInk=async x=>read(`(()=>{const g=RamifiedMinigames.__test.getGeometry(),c=RamifiedMinigames.__test.getLightView().camera,n=document.querySelector('#mosaic-canvas'),ctx=n.getContext('2d');const px=Math.round((g.width/2+c.x+c.scale*((g.lightOffsetX||0)+g.margin+${x}*g.size-g.width/2))*n.width/g.width),py=Math.round((g.height/2+c.y+c.scale*((g.lightOffsetY||0)+g.margin+.5*g.size-g.height/2))*n.height/g.height);return Math.min(...Array.from(ctx.getImageData(px-2,py,5,1).data).filter((_,i)=>i%4===0))})()`);
    // Grid lines land on different subpixels, so compare with their range.
    assert.equal(await read('RamifiedMinigames.__test.getLightBoundaries().radial.length'),0);
    const gridInk=[await edgeInk(1),await edgeInk(2),await edgeInk(3)], seamlessEdge=await edgeInk(4);
    assert(seamlessEdge>=Math.min(...gridInk)-5&&seamlessEdge<=Math.max(...gridInk)+10,'no portal-only seam in seamless mode');
    await view('light-distinct');
    assert((await read('RamifiedMinigames.__test.getLightBoundaries().glue.length'))>0,'distinct mode has colored glue edges');
    assert.notEqual(await edgeInk(4),seamlessEdge,'distinct mode adds a visible colored seam');
    await view('light-seamless');
    await start('sokoban','curling-on-cube');
    assert((await light()).placing);
    await place(await playerPoint());
    await view('usual');await screenshot('curling-on-cube-usual');
    await view('light-distinct');await screenshot('curling-on-cube-distinct');
    await view('light-seamless');await screenshot('curling-on-cube-seamless');
    // The four corners around the light's face are where copies disagree.
    const corners=await read("RamifiedMinigames.__test.getLightBoundaries().radial.map(l=>l.a.x.toFixed(2)+','+l.a.y.toFixed(2))");
    for(const corner of ['9.00,3.00','12.00,3.00','9.00,6.00','12.00,6.00'])assert(corners.includes(corner),'light boundary starts at '+corner);
    // Continuous pointer-driven rendering at the default camera.
    await click('#fullscreen-place-light');
    const a=await screen((await light()).point.x,(await light()).point.y);
    await read('RamifiedMinigames.__test.startLightRenderTiming()');
    await press(a);
    for(let i=0;i<32;i++)await move({x:a.x+Math.sin(i/5)*24,y:a.y+Math.cos(i/5)*24});
    await release(a);
    const times=await read('RamifiedMinigames.__test.stopLightRenderTiming()');
    times.sort((a,b)=>a-b);
    console.log(`curling-on-cube drag: median ${((times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2).toFixed(2)} ms, max ${times.at(-1).toFixed(2)} ms (${times.length} renders)`);
    for(const [width,height] of [[1280,900],[390,844]]){
      await resize(width,height);
      for(const fullscreen of [false,true]){
        if(fullscreen){
          await client.send('Runtime.evaluate',{expression:'RamifiedMinigames.player.fullscreen()',userGesture:true,awaitPromise:true});
          await waitFor(()=>read('!!document.fullscreenElement'),5000,'fullscreen');
        }
        const midpoint=await read("(()=>{const r=document.querySelector('#mosaic-canvas').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()");
        await client.send('Input.dispatchMouseEvent',{type:'mouseWheel',...midpoint,deltaX:0,deltaY:600,modifiers:2});
        const state=await light();
        const p=await screen(state.point.x,state.point.y);
        await client.send('Input.dispatchMouseEvent',{type:'mouseWheel',x:p.x,y:p.y,deltaX:0,deltaY:-150,modifiers:2});
        assert((await light()).camera.scale>state.camera.scale);
        const panStart=await screen(state.point.x,state.point.y);
        await client.send('Input.dispatchMouseEvent',{type:'mousePressed',x:panStart.x,y:panStart.y,button:'middle',buttons:4,clickCount:1});
        await client.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:panStart.x+12,y:panStart.y+8,button:'middle',buttons:4});
        await client.send('Input.dispatchMouseEvent',{type:'mouseReleased',x:panStart.x+12,y:panStart.y+8,button:'middle',buttons:0,clickCount:1});
        assert.notEqual((await light()).camera.x,state.camera.x);
        await click('#fullscreen-place-light');
        await place(state.point);
        pointNear((await light()).point,state.point);
        await click('#fullscreen-place-light');
        const base=(await light()).point;
        const center=await screen(base.x,base.y);
        await touch('touchStart',[center]);
        await touch('touchStart',[center,{x:center.x+30,y:center.y}]);
        await touch('touchMove',[{x:center.x-10,y:center.y},{x:center.x+40,y:center.y}]);
        await touch('touchEnd',[]);
        assert((await light()).placing);assert.deepEqual((await light()).point,base);
        await key('Escape');
        if(fullscreen)await read('document.exitFullscreen()');
      }
    }
    const boardIds=['classic-fans-glue','cross','curling','curling-on-cube','loop','orbox-b-glued','pedestrian','remote-rotate'];
    for(const [width,height] of [[1280,900],[390,844]]){
      await resize(width,height);
      for(const fullscreen of [false,true]){
        if(fullscreen){
          await client.send('Runtime.evaluate',{expression:'RamifiedMinigames.player.fullscreen()',userGesture:true,awaitPromise:true});
          await waitFor(()=>read('!!document.fullscreenElement'),5000,'fullscreen alignment');
        }
        for(const id of boardIds){
          await start('sokoban',id);
          await view('usual');
          for(const checked of [false,true]){
            await read("(()=>{const n=document.querySelector('#show-board-coordinates');n.checked="+checked+";n.dispatchEvent(new Event('change',{bubbles:true}))})()");
            await delay(60);
            const ordinaryRect=await boardRect(), ordinaryImage=await board();
            await view('light-distinct');
            if((await light()).placing)await key('Escape');
            await resetCamera();
            await assertAlignment(ordinaryRect);
            await key('l','KeyL');
            assert.equal(await board(),ordinaryImage);
            await key('l','KeyL');
            await assertAlignment(ordinaryRect);
            await view('usual');
          }
        }
        if(fullscreen)await read('document.exitFullscreen()');
      }
    }
    await start('sokoban','curling-on-cube');
    await view('light-seamless');await resetCamera();
    if((await light()).placing)await key('Escape');
    await wheel(await center(),-300,2);
    for(const [dx,dy] of [[2000,0],[-2000,0],[0,2000],[0,-2000]]){
      await pan(dx,dy);await checkOverlap();
    }
    await resetCamera();
    const boxPoint=await read('(()=>{const g=RamifiedMinigames.__test.getGame(),i=g.boxes[0].index;return{x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5}})()');
    await click('#fullscreen-place-light');await place(boxPoint);
    const lampScreen=await screen(boxPoint.x,boxPoint.y);
    const lampPixel=await read("(()=>{const n=document.querySelector('#mosaic-canvas'),r=n.getBoundingClientRect();return [...n.getContext('2d').getImageData(Math.round(("+lampScreen.x+"-r.x)*n.width/r.width),Math.round(("+lampScreen.y+"-r.y)*n.height/r.height),1,1).data]})()");
    assert(lampPixel[0]>220&&lampPixel[1]>160&&lampPixel[2]<150,'lamp is above the cargo');
    await screenshot('lamp-on-box');
    // Compare flat pixels in the same regions before and after dimming.
    await resize(1280,900);
    await wheel(await center(),3600,2);
    const sampleLayers=()=>read('('+function(){
      const t=RamifiedMinigames.__test,g=t.getGeometry(),l=t.getLightView(),n=document.querySelector('#mosaic-canvas');
      const ctx=n.getContext('2d'),image=ctx.getImageData(0,0,n.width,n.height),lines=t.getLightBoundaries();
      const pixel=p=>({x:Math.round((g.width/2+l.camera.x+l.camera.scale*((g.lightOffsetX||0)+g.margin+p.x*g.size-g.width/2))*n.width/g.width),
        y:Math.round((g.height/2+l.camera.y+l.camera.scale*((g.lightOffsetY||0)+g.margin+p.y*g.size-g.height/2))*n.height/g.height)});
      const color=(x,y)=>Array.from(image.data.slice((y*n.width+x)*4,(y*n.width+x)*4+3));
      const distance=(p,a,b)=>{
        const dx=b.x-a.x,dy=b.y-a.y, f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
        return Math.hypot(p.x-a.x-f*dx,p.y-a.y-f*dy);
      };
      const found={};
      for(const region of l.regions) {
        if(region.approximate)continue;
        const depth=Math.min(4,region.depth),poly=region.polygon;
        const mid=poly.reduce((p,q)=>({x:p.x+q.x/poly.length,y:p.y+q.y/poly.length}),{x:0,y:0});
        for(const v of [mid,...poly]){
          const p={x:(v.x+mid.x)/2,y:(v.y+mid.y)/2};
          const local=RamifiedLightView.apply(RamifiedLightView.inverse(region.T),p);
          const outside=local.x<0||local.x>g.cols||local.y<0||local.y>g.rows;
          const name=depth+':'+outside;
          if(found[name]||Math.hypot(p.x-l.point.x,p.y-l.point.y)<.6)continue;
          if([...lines.radial,...lines.glue].some(line=>distance(p,line.a,line.b)*g.size*l.camera.scale*g.cssScale<5))continue;
          const q=pixel(p);
          if(q.x<4||q.y<4||q.x>=n.width-4||q.y>=n.height-4)continue;
          const rgb=color(q.x,q.y);
          if(![-2,0,2].every(dx=>[-2,0,2].every(dy=>color(q.x+dx,q.y+dy).every((v,i)=>Math.abs(v-rgb[i])<2))))continue;
          found[name]={...q,rgb,depth,outside};
        }
      }
      return Object.values(found);
    }.toString()+')()');
    const samples=await sampleLayers();
    for(let depth=0;depth<=4;depth++)assert(samples.some(sample=>sample.depth===depth),'sample for layer '+depth);
    const checkLayers=async samples=>{
    await view('light-distinct');
    const actualColors=await read('('+function(points){
      const ctx=document.querySelector('#mosaic-canvas').getContext('2d');
      return points.map(p=>[...ctx.getImageData(p.x,p.y,1,1).data].slice(0,3));
    }.toString()+')('+JSON.stringify(samples)+')');
    samples.forEach(({rgb,depth},i)=>{
      const luminance=.213*rgb[0]+.715*rgb[1]+.072*rgb[2];
      const factor=[1,.90,.74,.60,.48][depth];
      const expected=depth?rgb.map(v=>(.55*v+.45*luminance)*.86*factor):rgb;
      actualColors[i].forEach((value,k)=>assert(Math.abs(value-expected[k])<=6,'layer '+depth+' expected '+expected+' got '+actualColors[i]));
    });
    };
    await checkLayers(samples);
    // Every outer edge of the cube is glued; use a board whose copies show
    // the area outside the grid to check the dimmed fill.
    await start('sokoban','classic-fans-glue');await view('light-seamless');
    if((await light()).placing)await key('Escape');
    await resetCamera();
    const outsideSamples=await sampleLayers();
    assert(outsideSamples.some(sample=>sample.outside&&sample.depth>0),'outside dimmed fill sample');
    await checkLayers(outsideSamples);
    await start('sokoban','curling-on-cube');await view('light-distinct');
    if((await light()).placing)await key('Escape');
    const lineProbe=await read('('+function(){
      const t=RamifiedMinigames.__test,g=t.getGeometry(),l=t.getLightView(),n=document.querySelector('#mosaic-canvas'),ctx=n.getContext('2d');
      const lines=t.getLightBoundaries(),pixel=p=>({
        x:Math.round((g.width/2+l.camera.x+l.camera.scale*((g.lightOffsetX||0)+g.margin+p.x*g.size-g.width/2))*n.width/g.width),
        y:Math.round((g.height/2+l.camera.y+l.camera.scale*((g.lightOffsetY||0)+g.margin+p.y*g.size-g.height/2))*n.height/g.height)});
      const patchPixels=p=>{
        if(p.x<3||p.y<3||p.x>=n.width-3||p.y>=n.height-3)return [];
        const data=ctx.getImageData(p.x-2,p.y-2,5,5).data;
        return Array.from({length:25},(_,i)=>Array.from(data.slice(i*4,i*4+3)));
      };
      for(const line of lines.glue.filter(line=>line.depth===0)) {
        const p=pixel({x:(line.a.x+line.b.x)/2,y:(line.a.y+line.b.y)/2});
        const expected=t.glueColor(t.getGame().preset.gluedEdges[line.pair]);
        const color=document.createElement('canvas').getContext('2d');
        color.fillStyle=expected;color.fillRect(0,0,1,1);
        const rgb=[...color.getImageData(0,0,1,1).data].slice(0,3);
        if(patchPixels(p).some(value=>value.every((v,i)=>Math.abs(v-rgb[i])<5)))return {p,rgb};
      }
      return null;
    }.toString()+')()');
    assert(lineProbe,'visible glue line has its pair color');
    await view('light-seamless');
    assert(await read('('+function(probe){
      const ctx=document.querySelector('#mosaic-canvas').getContext('2d'),d=ctx.getImageData(probe.p.x-2,probe.p.y-2,5,5).data;
      return !Array.from({length:25},(_,i)=>Array.from(d.slice(i*4,i*4+3))).some(value=>value.every((v,i)=>Math.abs(v-probe.rgb[i])<5));
    }.toString()+')('+JSON.stringify(lineProbe)+')'),'seamless omits glue colors');
    // Find radial line pixels over a light flat background, at several
    // distances, and compare the ink after accounting for subpixel coverage.
    const radialInk=await read('('+function(){
      const t=RamifiedMinigames.__test,g=t.getGeometry(),l=t.getLightView(),n=document.querySelector('#mosaic-canvas'),ctx=n.getContext('2d');
      const entries=[];
      for(const {a,b} of t.getLightBoundaries().radial) {
        const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
        if(length*g.size*l.camera.scale*g.cssScale<10)continue;
        for(const f of [.15,.5,.85]) {
          const p={x:a.x+f*dx,y:a.y+f*dy};
          const x=Math.round((g.width/2+l.camera.x+l.camera.scale*((g.lightOffsetX||0)+g.margin+p.x*g.size-g.width/2))*n.width/g.width);
          const y=Math.round((g.height/2+l.camera.y+l.camera.scale*((g.lightOffsetY||0)+g.margin+p.y*g.size-g.height/2))*n.height/g.height);
          if(x<4||y<4||x>=n.width-4||y>=n.height-4)continue;
          const data=ctx.getImageData(x-3,y-3,7,7).data,red=Array.from(data).filter((_,i)=>i%4===0);
          if(red.filter(v=>v>245).length<25)continue;
          const ink=Math.min(...red);
          entries.push({distance:Math.hypot(p.x-l.point.x,p.y-l.point.y),ink});
        }
      }
      entries.sort((a,b)=>a.distance-b.distance);
      return entries;
    }.toString()+')()');
    assert(radialInk.length>=2,'near and distant radial boundary samples');
    assert(radialInk.at(-1).distance>radialInk[0].distance);
    assert(radialInk[0].ink<160&&radialInk.at(-1).ink<160,'radial lines are visible at both distances');
    assert(Math.abs(radialInk.at(-1).ink-radialInk[0].ink)<=35,'radial border ink stays uniform');
    await view('light-distinct');
    // The known copy-edge artifact must be gone even with boundary strokes
    // suppressed. Force fresh partitions before and after the pixel probe.
    await resetCamera();
    await click('#fullscreen-place-light');await place({x:9.5,y:4.5});
    await read("window.__originalLightBoundaries=RamifiedLightView.buildBoundaries;RamifiedLightView.buildBoundaries=()=>({radial:[],glue:[]})");
    try{
      await wheel(await center(),Math.log(1/.58)/.0015,2);
      const q=await screen(-1.1,6.95);
      const patch=await read("(()=>{const n=document.querySelector('#mosaic-canvas'),r=n.getBoundingClientRect(),x=Math.round(("+q.x+"-r.x)*n.width/r.width),y=Math.round(("+q.y+"-r.y)*n.height/r.height);return [...n.getContext('2d').getImageData(x-2,y-2,5,5).data]})()");
      assert(Math.max(...patch.filter((_,i)=>i%4===0))<235,'no pale diagonal copy edge without new strokes');
    }finally{
      await read("RamifiedLightView.buildBoundaries=window.__originalLightBoundaries;delete window.__originalLightBoundaries");
      await resetCamera();
    }
    await view('light-seamless');
    // Toggle during a legal move, then allow its normal animation to finish.
    const legal=await read("(()=>{const e=RamifiedMinigames,g=e.__test.getGame();return Object.keys(e.DIRS).find(d=>e.moveSokobanPlayers(g,e.DIRS[d]).changed)})()");
    const oldMoves=await moves(),oldLight=await light();
    await key({E:'ArrowRight',S:'ArrowDown',W:'ArrowLeft',N:'ArrowUp'}[legal]);
    await key('l','KeyL');
    await ready();
    assert.equal(await moves(),oldMoves+1);
    await key('l','KeyL');assert.deepEqual((await light()).point,oldLight.point);
    await click('#study-sokoban-undo');await ready();
    await resize(390,844);
    await wheel(await center(),-180,2);
    await click('#fullscreen-place-light');
    assert(await read("(()=>{const t=document.querySelector('#player-toolbar').getBoundingClientRect(),h=document.querySelector('#study-sokoban-hud').getBoundingClientRect();return [...document.querySelectorAll('#fullscreen-action-shell button')].filter(n=>n.getClientRects().length).every(n=>{const r=n.getBoundingClientRect();return r.left>=t.left-.5&&r.right<=t.right+.5&&r.bottom<=h.top+.5})})()"));
    await screenshot('mobile-toolbar-all-buttons');
    await key('Escape');await resetCamera();
    await view('light-seamless');
    await resize(1280,900);
    await start('sokoban','curling-on-cube');
    await view('usual');
    const seamDirection=await read('('+function(){
      const api=RamifiedMinigames,g=api.__test.getGame();
      const doors=RamifiedLightView.buildDoors(g.preset,api.__test);
      const door=doors.find(d=>Math.abs(d.M[1])===1&&!g.boxes.some(b=>b.index===(d.edge.row-1)*g.preset.cols+d.edge.col-1||b.index===(d.destination.row-1)*g.preset.cols+d.destination.col-1));
      const state=api.cloneGameState(g);
      state.ice.clear();
      state.players[0].index=(door.edge.row-1)*g.preset.cols+door.edge.col-1;
      api.__test.setGame(state);
      api.player.refreshPresentation();
      return door.edge.dir;
    }.toString()+')()');
    await delay(100);
    await screenshot('player-before-rotating-seam');
    await key(['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'][seamDirection]);
    await ready();
    assert(await read("!!RamifiedMinigames.__test.getGame().players[0].orientation"));
    await screenshot('player-after-rotating-seam');
    await view('light-seamless');
    await client.send('Page.reload',{ignoreCache:true});await ready();
    if(await visible('#player-continue')) await click('#player-continue');
    else {
      await click('#player-new');
      if(await read('document.querySelector("[data-game-mode=sokoban]").hidden'))await click('#player-games-next');
      await click('[data-game-mode=sokoban]');
      await click('#player-level-3');
      if(await visible('#player-confirm-new'))await click('#player-confirm-new');
    }
    await waitFor(()=>read('document.querySelector("#player-menu").hidden'),5000,'resumed');
    assert.equal(await read("localStorage.getItem('ramified-minigames-light-view-v1')"),'light-seamless');
    await start('sokoban','curling-on-cube');
    await open();
    assert.equal(await read('document.querySelector("#fullscreen-wrapped-view-mode").value'),'light-seamless');
    await close();
    assert.deepEqual(errors,[]);
    console.log('Light view browser interactions, view preferences, screenshots and viewport checks passed');
  }finally{
    if(session){session.client.close();await stopBrowser(session.browser,session.profile);}
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

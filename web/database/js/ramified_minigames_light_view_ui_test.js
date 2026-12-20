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
    const start=async (mode,id,boundary=mode==='gomoku'?'torus':null,boardSize=null)=>{
      // A computer reply (e.g. Chinese Checkers) may still be animating; setup is refused until it settles.
      await ready();
      assert(await read(`(async()=>{const p=RamifiedMinigames.player;if(!await p.beginSetup(${JSON.stringify(mode)},{presetId:${JSON.stringify(id)}}))return false;
        if(${JSON.stringify(boardSize)}){const n=document.querySelector('#gomoku-board-size');n.value=${JSON.stringify(boardSize)};n.dispatchEvent(new Event('change',{bubbles:true}));}
        if(${JSON.stringify(boundary)}){const n=document.querySelector('#boundary-glue-mode');n.value=${JSON.stringify(boundary)};n.dispatchEvent(new Event('change',{bubbles:true}));}
        if(${JSON.stringify(mode)}==='gomoku'||${JSON.stringify(mode)}==='connect-four'){const n=document.querySelector(${JSON.stringify(mode)}==='gomoku'?'#gomoku-white-controller':'#connect-four-yellow-controller');n.value='human';n.dispatchEvent(new Event('change',{bubbles:true}));}
        return p.commitSetup(${mode==='sokoban'?JSON.stringify({sokobanLevelId:id}):'{}'})})()`));
      await ready(); await delay(120);
    };
    const open=async()=>{await read('RamifiedMinigames.player.settings()');await waitFor(()=>visible('.fullscreen-settings-dialog'),5000,'settings');await click('#fullscreen-settings-display-tab');};
    const close=async()=>{await click('#fullscreen-settings-close');await delay(120);};
    const optionValues=()=>read('[...document.querySelector("#fullscreen-wrapped-view-mode").options].map(o=>o.value)');
    const select=mode=>read(`(()=>{const n=document.querySelector('#fullscreen-wrapped-view-mode');n.value='${mode}';n.dispatchEvent(new Event('change',{bubbles:true}))})()`);
    const view=async mode=>{await open();await select(mode);await close();};
    const light=()=>read('(()=>{const l=RamifiedMinigames.__test.getLightView();return l&&{point:l.point,camera:l.camera,placing:l.placing}})()');
    const assertLightHintLayout=async mode=>{
      assert(await read(`(()=>{const n=document.querySelector('#study-light-board-hint'),r=n.getBoundingClientRect();
        if(!n.getClientRects().length||getComputedStyle(n).visibility!=='visible')return false;
        return ['#mosaic-canvas','#study-status','#study-hud','#player-toolbar','#player-actions summary'].every(s=>{
          const el=document.querySelector(s);if(!el?.getClientRects().length||getComputedStyle(el).visibility!=='visible')return true;
          const q=el.getBoundingClientRect();return r.right<=q.left||r.left>=q.right||r.bottom<=q.top+.5||r.top>=q.bottom-.5;
        });})()`),`${mode}: move hint does not overlap board, status, or controls`);
    };
    const frame=()=>read('RamifiedMinigames.__test.getLightView().frame');
    const animating=()=>read('RamifiedMinigames.__test.getLightView().animating');
    const controlled=()=>read('RamifiedMinigames.__test.getLightView().controlled');
    const identity=[1,0,0,1,0,0];
    const lampWorld=()=>read('(()=>{const l=RamifiedMinigames.__test.getLightView();return RamifiedLightView.apply(l.frame,l.point)})()');
    const controlledWorld=()=>read('(()=>{const t=RamifiedMinigames.__test,l=t.getLightView(),g=t.getGame(),i=g.players[0].index;return l.controlled&&RamifiedLightView.apply(RamifiedLightView.compose(l.frame,l.controlled),{x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5})})()');
    const board=()=>read('document.querySelector("#mosaic-canvas").toDataURL()');
    const moves=()=>read('RamifiedMinigames.__test.getGame().moves');
    const snapshot=()=>read('RamifiedMinigames.__test.getGame().players.map(p=>p.index)');
    const screen=(x,y)=>read(`(()=>{const g=RamifiedMinigames.__test.getGeometry(),r=document.querySelector('#mosaic-canvas').getBoundingClientRect(),c=RamifiedMinigames.__test.getLightView()?.camera||{scale:1,x:0,y:0};return{x:r.x+(g.width/2+c.x+c.scale*((g.lightOffsetX||0)+g.margin+${x}*g.size-g.width/2))*r.width/g.width,y:r.y+(g.height/2+c.y+c.scale*((g.lightOffsetY||0)+g.margin+${y}*g.size-g.height/2))*r.height/g.height}})()`);
    const playerPoint=()=>read('(()=>{const g=RamifiedMinigames.__test.getGame(),i=g.players[0].index;return{x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5}})()');
    const press=point=>mouse(client,'mousePressed',point.x,point.y,1);
    const move=point=>mouse(client,'mouseMoved',point.x,point.y,1);
    const release=point=>mouse(client,'mouseReleased',point.x,point.y,0);
    const touch=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points.map((p,id)=>({...p,id}))});
    const place=async(point,keepMoving=false)=>{const p=await screen(point.x,point.y);await press(p);await release(p);await delay(80);if(await animating())await waitFor(async()=>!await animating(),2000,'round light return');if(!keepMoving&&(await light()).placing)await click('#fullscreen-place-light');};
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
      if(await visible('#fullscreen-reset-view')) {await click('#fullscreen-reset-view');await waitFor(async()=>!await visible('#fullscreen-reset-view'),3000,'reset animation');}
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
    assert.deepEqual(await optionValues(),['usual','wrapped','light-distinct','light-seamless','light-circle']);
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
    assert.deepEqual(await optionValues(),['usual','light-distinct','light-seamless','light-circle']);
    for(const locale of ['zh-CN','en']){
      await read(`SiteI18n.setLocale('${locale}')`);
      await delay(50);
      const texts=await read('[...document.querySelector("#fullscreen-wrapped-view-mode").options].map(o=>o.textContent)');
      assert.deepEqual(texts.slice(1),locale==='en'?['fan light: dim copies','fan light: identical copies','round light']:['扇形灯：区分副本','扇形灯：无差别','圆形灯']);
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
    const dragStart=await screen(initial.x+.35,initial.y+.35);
    const dragEnd=await screen(initial.x,initial.y);
    await press(dragStart);await move(dragEnd);await release(dragEnd);
    assert((await light()).placing);await click('#fullscreen-place-light');
    assert.equal(await moves(),0);assert(!(await light()).placing);
    pointNear((await light()).point,{x:initial.x-.35,y:initial.y-.35});
    await click('#fullscreen-place-light');await place(initial);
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
    assert((await light()).placing);await click('#fullscreen-place-light');
    times.sort((a,b)=>a-b);
    const fanMedian=(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2;
    console.log(`curling-on-cube drag: median ${fanMedian.toFixed(2)} ms, max ${times.at(-1).toFixed(2)} ms (${times.length} renders)`);
    const baselineMedian=Number(process.env.RAMIFIED_LIGHT_BASELINE_MEDIAN_MS);
    assert(fanMedian<16||baselineMedian>0&&fanMedian<=1.25*baselineMedian,`fan light render median ${fanMedian} ms, simultaneous baseline ${baselineMedian||'unavailable'}`);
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
    // Preferences are kept per board profile; the default entry covers glued presets.
    assert.equal(await read("(v=>{try{return JSON.parse(v).default}catch(e){return v}})(localStorage.getItem('ramified-minigames-light-view-v1'))"),'light-seamless');
    await start('sokoban','curling-on-cube');
    await open();
    assert.equal(await read('document.querySelector("#fullscreen-wrapped-view-mode").value'),'light-seamless');
    await close();
    // Sample the round light against the actual ordinary board. Flat
    // neighborhoods avoid antialiasing of the differently tiled cover.
    const captureOrdinary=()=>read('('+function(){
      const n=document.querySelector('#mosaic-canvas'),g=RamifiedMinigames.__test.getGeometry();
      window.__circleOrdinary={image:n.getContext('2d').getImageData(0,0,n.width,n.height),g:{margin:g.margin,size:g.size,width:g.width,height:g.height}};
    }.toString()+')()');
    const checkCirclePixels=async(cross=false,part='all')=>{
      const counts=await read('('+function(torus,part){
        const api=RamifiedMinigames.__test,g=api.getGeometry(),l=api.getLightView(),circle=api.getLightCircle();
        const n=document.querySelector('#mosaic-canvas'),image=n.getContext('2d').getImageData(0,0,n.width,n.height);
        const ordinary=window.__circleOrdinary,doors=RamifiedLightView.buildDoors(api.getGame().preset,api);
        const unit=(x,y)=>({x:(g.width/2+(x*g.width/n.width-g.width/2-l.camera.x)/l.camera.scale-(g.lightOffsetX||0)-g.margin)/g.size,
          y:(g.height/2+(y*g.height/n.height-g.height/2-l.camera.y)/l.camera.scale-(g.lightOffsetY||0)-g.margin)/g.size});
        const pixel=(im,x,y)=>x<0||y<0||x>=im.width||y>=im.height?[255,253,248]:Array.from(im.data.slice((y*im.width+x)*4,(y*im.width+x)*4+3));
        const flat=(im,x,y,rgb)=>[-2,0,2].every(dx=>[-2,0,2].every(dy=>pixel(im,x+dx,y+dy).every((v,k)=>Math.abs(v-rgb[k])<=1)));
        const distance=(p,a,b)=>{
          const dx=b.x-a.x,dy=b.y-a.y,f=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
          return Math.hypot(p.x-a.x-f*dx,p.y-a.y-f*dy);
        };
        const reach=Math.max(...[0,n.width].flatMap(x=>[0,n.height].map(y=>{const p=unit(x,y);return Math.hypot(p.x-l.point.x,p.y-l.point.y);})));
        const scale=g.size*g.cssScale*l.camera.scale;
        const radius=Math.min(reach,circle.radius);
        const stops=[[0,[255,205,80],.55],[.45,[255,222,130],.32],[1,[255,236,180],.14]];
        const counts={skipped:0,inside:0,outside:0,copy:0,blank:0,mismatches:[]};
        if(torus && (Number.isFinite(circle.radius)||circle.corners.length||api.getLightBoundaries().radial.length))throw Error('torus has circle boundary');
        // A lamp beside a door lights barely half a cell: sample it densely.
        const step=radius*scale<60?1:5;
        for(let y=5;y<image.height-5;y+=step)for(let x=5;x<image.width-5;x+=step){
          const p=unit(x+.5,y+.5),r=Math.hypot(p.x-l.point.x,p.y-l.point.y);
          if(r<.36||Math.abs(r-circle.radius)*scale<7)continue;
          const inside=r<circle.radius;
          if(part===(inside?'outside':'inside'))continue;
          if(inside&&api.getLightBoundaries().glue.some(line=>distance(p,line.a,line.b)*scale<6))continue;
          // A ray exactly through a grid corner is ambiguous: trace both sides.
          const [hit,twin]=inside?[-1e-6,1e-6].map(e=>RamifiedLightView.traceLight(doors,l.point,
            {x:p.x-e*(p.y-l.point.y),y:p.y+e*(p.x-l.point.x)})):[null,null];
          if(inside&&(!hit||!twin||Math.hypot(hit.point.x-twin.point.x,hit.point.y-twin.point.y)>1e-3)){counts.skipped++;continue;}
          const local=hit?hit.point:p;
          // Ordinary tiles leave tiny gutters, while the lit copies overlap.
          if(inside&&[local.x,local.y].some(v=>Math.abs(v-Math.round(v))*scale<6))continue;
          const ox=Math.floor((ordinary.g.margin+local.x*ordinary.g.size)*ordinary.image.width/ordinary.g.width);
          const oy=Math.floor((ordinary.g.margin+local.y*ordinary.g.size)*ordinary.image.height/ordinary.g.height);
          const rgb=pixel(ordinary.image,ox,oy);
          if(!flat(ordinary.image,ox,oy,rgb))continue;
          let expected;
          if(!inside){
            expected=rgb.map((v,k)=>.73*v+.27*[38,30,20][k]);
            counts.outside++;
            if(ox<0||oy<0||ox>=ordinary.image.width||oy>=ordinary.image.height)counts.blank++;
          }else{
            const f=Math.min(1,r/radius),i=f<.45?0:1,[a,c,alpha]=stops[i],[b,d,beta]=stops[i+1],t=(f-a)/(b-a);
            expected=rgb.map((v,k)=>v*((1-t)*(1-alpha+alpha*c[k]/255)+t*(1-beta+beta*d[k]/255)));
            counts.inside++;
            if(hit.T.join(',')!==RamifiedLightView.IDENTITY.join(','))counts.copy++;
          }
          const actual=pixel(image,x,y),tolerance=inside?5:3;
          if(actual.some((v,k)=>Math.abs(v-expected[k])>tolerance)&&counts.mismatches.length<10)counts.mismatches.push({p,local,inside,rgb,actual,expected});
        }
        return counts;
      }.toString()+')('+cross+','+JSON.stringify(part)+')');
      assert(!counts.mismatches.length,JSON.stringify(counts));
      if(part!=='outside')assert(counts.inside>0&&counts.copy>0,JSON.stringify(counts));
      assert(counts.skipped<=.02*(counts.inside+counts.outside),JSON.stringify(counts));
      if(cross)assert.equal(counts.outside,0);
      else if(part!=='inside')assert(counts.outside>0,JSON.stringify(counts));
    };
    await resize(1280,900);
    for(const id of boardIds){
      await start('sokoban',id);await view('light-circle');
      if((await light()).placing)await key('Escape');
      await resetCamera();
      await click('#fullscreen-place-light');await place(await playerPoint());
      await screenshot('circle-'+id);
      if(['classic-fans-glue','curling-on-cube','cross'].includes(id)){
        if(id!=='cross') {
          const nearDoor=id==='curling-on-cube'?{x:10.5,y:3.2}:await read('('+function(){
            const api=RamifiedMinigames.__test,game=api.getGame(),d=RamifiedLightView.buildDoors(game.preset,api)[0];
            return {x:(d.a.x+d.b.x)/2-.22*d.n.x,y:(d.a.y+d.b.y)/2-.22*d.n.y};
          }.toString()+')()');
          await click('#fullscreen-place-light');await place(nearDoor);
        }
        const saved=await light();
        await view('light-distinct');const fanImage=await board();
        await view('light-circle');await view('light-distinct');assert.equal(await board(),fanImage);
        await view('usual');const ordinaryImage=await board();await captureOrdinary();
        await view('light-circle');assert.deepEqual(await light(),saved);
        // The strip beyond a one-cell door is too thin to sample unzoomed.
        // Zooming redraws fine marks, so compare the outside unzoomed.
        if(id==='classic-fans-glue'){
          await checkCirclePixels(false,'outside');
          await wheel(await screen(saved.point.x,saved.point.y),-450,2);
          await checkCirclePixels(false,'inside');
          await resetCamera();
        }else await checkCirclePixels(id==='cross');
        await key('l','KeyL');assert.equal(await board(),ordinaryImage);
        if(id==='curling-on-cube')await screenshot('circle-curling-on-cube-off');
        await key('l','KeyL');assert.deepEqual(await light(),saved);
        if(id==='curling-on-cube'){
          await screenshot('circle-curling-on-cube-near-glue');
          const circle=await read('RamifiedMinigames.__test.getLightCircle()');
          await wheel(await center(),-300,2);await pan(30,20);
          assert.deepEqual(await read('RamifiedMinigames.__test.getLightCircle()'),circle);
          await resetCamera();
          // The CPU may be throttled, so a fan light measured at the same
          // moment is the reference when the absolute target is missed.
          const dragMedian=async(mode,shot)=>{
            await view(mode);
            if(!(await light()).placing)await click('#fullscreen-place-light');
            const a=await screen(10.5,4.5);
            await read('RamifiedMinigames.__test.startLightRenderTiming()');
            await press(a);
            for(let i=0;i<32;i++){
              await move({x:a.x+Math.sin(i/5)*17,y:a.y+Math.cos(i/5)*17});
              if(i===12&&shot)await screenshot('circle-curling-on-cube-drag');
            }
            await release(a);
            const times=(await read('RamifiedMinigames.__test.stopLightRenderTiming()')).sort((a,b)=>a-b);
            assert((await light()).placing);await click('#fullscreen-place-light');
            return (times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2;
          };
          for(const minimum of [false,true]){
            if(minimum)await wheel(await center(),3600,2);
            const fan=await dragMedian('light-distinct'),round=await dragMedian('light-circle',!minimum);
            console.log(`${minimum?'Minimum':'Default'} zoom drag: round light median ${round.toFixed(2)} ms, fan light median ${fan.toFixed(2)} ms`);
            if(!minimum)assert(round<16||round<=1.25*fan,`round light render median ${round} ms, fan light ${fan} ms`);
          }
          await resetCamera();
          await click('#fullscreen-place-light');await place({x:10.5,y:4.5});
          assert.notEqual((await read('RamifiedMinigames.__test.getLightCircle()')).radius,circle.radius);
          await resize(390,844);await screenshot('circle-curling-on-cube-mobile');await resize(1280,900);
        }
      }
    }
    // Push cargo through a glued edge, then sample the ordinary and unfolded
    // positions after the same live animation has completed.
    await start('sokoban','curling-on-cube');await view('light-circle');await resetCamera();
    if((await light()).placing)await key('Escape');
    await read('('+function(){
      const api=RamifiedMinigames,state=api.cloneGameState(api.__test.getGame());
      state.ice.clear();state.players[0].index=58;state.boxes.find(b=>b.index===58).index=59;
      api.__test.setGame(state);api.player.refreshPresentation();
    }.toString()+')()');
    await click('#fullscreen-place-light');await place({x:11.75,y:4});
    await key('ArrowRight');await ready();
    assert(await read('RamifiedMinigames.__test.getGame().players[0].index===59&&RamifiedMinigames.__test.getGame().boxes.some(b=>b.index===48)'));
    await key('l','KeyL');await captureOrdinary();await key('l','KeyL');await checkCirclePixels();
    // A visible rotating seam of the cube joins the top of the right-hand
    // middle face to the east of the upper face.
    await start('sokoban','curling-on-cube');await view('light-seamless');await resetCamera();
    if((await light()).placing)await key('Escape');
    await read('('+function(){
      const e=RamifiedMinigames,g=e.cloneGameState(e.__test.getGame());
      g.ice.clear();g.players[0].index=5;
      e.__test.setGame(g);e.player.refreshPresentation();
    }.toString()+')()');
    await view('usual');const beforeRotatedOrdinary=await board();await view('light-seamless');
    const rotatedDrag=async({releaseAtEnd=true,pixels=false}={})=>{
      await resetCamera();
      const mode=await read("document.querySelector('#fullscreen-wrapped-view-mode').value");
      await view('light-circle');
      await click('#fullscreen-place-light');await place({x:8.5,y:3.5});
      await view(mode);
      assert.deepEqual(await frame(),identity);pointNear(await lampWorld(),{x:8.5,y:3.5});
      await click('#fullscreen-place-light');
      const start=await screen(8.5,3.5);
      const positions=[3.3,3.1,2.9,2.7];
      if(pixels)await read('window.__crossPixels=[]');
      await press(start);
      for(const y of positions) {
        const target=await screen(8.5,y);
        await move(target);
        pointNear(await lampWorld(),{x:8.5,y});
        if(pixels)await read("(()=>{const n=document.querySelector('#mosaic-canvas');window.__crossPixels.push(n.getContext('2d').getImageData(0,0,n.width,n.height).data)})()");
      }
      if(pixels){
        const changes=await read("(()=>{const frames=window.__crossPixels;delete window.__crossPixels;return frames.slice(1).map((f,i)=>f.reduce((n,v,k)=>n+Math.abs(v-frames[i][k]),0))})()");
        assert(changes[1]<=1.5*Math.max(changes[0],changes[2]),JSON.stringify(changes));
      }
      assert(Math.abs((await frame())[1])===1);
      const crossingFrame=await frame();
      if(releaseAtEnd){await release(await screen(8.5,2.7));assert((await light()).placing);await click('#fullscreen-place-light');}
      return crossingFrame;
    };
    const rotated=await rotatedDrag({pixels:true});
    assert.deepEqual(await frame(),rotated);
    assert(await visible('#fullscreen-reset-view'));
    assert(await controlled());
    await screenshot('fan-seamless-rotated');
    for(const input of [
      ()=>key('ArrowUp'),
      ()=>click('[data-move-dir="N"]'),
      async()=>{const p=await center();await press(p);await move({x:p.x,y:p.y-65});await release({x:p.x,y:p.y-65});}
    ]){
      const before=await controlledWorld();
      await input();await ready();
      const after=await controlledWorld();
      assert(after.y<before.y-.5&&Math.abs(after.x-before.x)<.035,'screen up moves controlled player up');
      await click('#study-sokoban-undo');await ready();
      pointNear(await controlledWorld(),before);
    }
    const seamBefore=await controlledWorld();
    await key('ArrowDown');await ready();
    pointNear(await controlledWorld(),{x:seamBefore.x,y:seamBefore.y+1});
    assert.notDeepEqual(await controlled(),identity);
    await screenshot('fan-player-after-seam');
    await click('#study-sokoban-undo');await ready();pointNear(await controlledWorld(),seamBefore);
    await resetCamera();assert.deepEqual(await frame(),identity);
    await rotatedDrag();await key('l','KeyL');
    assert.equal(await board(),beforeRotatedOrdinary,'turning off a rotated fan restores the ordinary pixels');
    await key('l','KeyL');assert.deepEqual(await frame(),identity);
    await view('light-circle');await click('#fullscreen-place-light');await place(await playerPoint());
    await view('light-distinct');
    await screenshot('fan-distinct-triangle-lamp-on-player');
    await view('light-seamless');await screenshot('fan-seamless-triangle-lamp-on-player');
    // Cancellation after a real crossing restores both chart and light.
    await rotatedDrag({releaseAtEnd:false});await key('Escape');await release(await screen(8.5,2.7));
    assert.deepEqual(await frame(),identity);pointNear(await lampWorld(),{x:8.5,y:3.5});
    await click('#fullscreen-place-light');
    const t0=await screen(8.5,3.5),t1=await screen(8.5,2.7);
    await touch('touchStart',[t0]);await touch('touchMove',[t1]);assert.notDeepEqual(await frame(),identity);
    await touch('touchStart',[t1,{x:t1.x+35,y:t1.y}]);await touch('touchEnd',[]);
    assert.deepEqual(await frame(),identity);pointNear(await lampWorld(),{x:8.5,y:3.5});
    await key('Escape');
    await view('light-circle');
    for(const reduced of [false,true]){
      await client.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduced?'reduce':'no-preference'}]});
      await rotatedDrag();
      await delay(280);assert(await animating());
      if(!reduced)await screenshot('round-light-return');
      await delay(650);assert(!await animating());assert.deepEqual(await frame(),identity);
    }
    const beforeInterrupt=await moves();
    await rotatedDrag();
    await key('ArrowLeft');await ready();assert(!await animating());assert.deepEqual(await frame(),identity);
    assert.equal(await moves(),beforeInterrupt+1);
    await view('light-seamless');await resize(390,844);await screenshot('fan-triangle-mobile');
    await resize(1280,900);await view('light-circle');
    await client.send('Page.reload',{ignoreCache:true});await ready();
    // The home page must be left through the player shell, which owns menu visibility and focus.
    if(await visible('#player-new'))await click('#player-new');
    if(await visible('#player-continue'))await click('#player-continue');
    else {
      if(await read('document.querySelector("[data-game-mode=sokoban]").hidden'))await click('#player-games-next');
      await click('[data-game-mode=sokoban]');
      await click('#player-level-3');
      if(await visible('#player-confirm-new'))await click('#player-confirm-new');
    }
    await waitFor(()=>read('document.querySelector("#player-menu").hidden && document.activeElement.id === "mosaic-canvas"'),5000,'resumed board focus');
    await start('sokoban','curling-on-cube');await open();
    assert.equal(await read('document.querySelector("#fullscreen-wrapped-view-mode").value'),'light-circle');
    await close();
    for(const mode of ['gomoku','go','reversi','lianliankan','2048']) {
      await resize(1280,900);
      await start(mode,'boundary-glue-board',mode==='2048'?'klein-bottle':'torus');
      assert(!await visible('#player-menu'),`${mode}: player menu is closed`);
      assert(await read('document.activeElement.id === "mosaic-canvas"'),`${mode}: board has focus`);
      await view('usual');
      if(mode==='2048') await read(`(()=>{const t=RamifiedMinigames.__test,g=t.getGame();const index=RamifiedMinigames.emptyExistingIndices(g)[0];g.bombs=[{index,kind:'red',value:128}];t.setGame(g)})()`);
      await view('wrapped');await view('usual');
      const before=await board();await screenshot(`${mode}-usual`);
      for(const lightMode of ['light-distinct','light-seamless','light-circle']) {
        await view(lightMode);
        if((await light()).placing){await assertLightHintLayout(mode);await screenshot(`${mode}-placing`);await place((await light()).point);}
        assert(await visible('#fullscreen-toggle-light'));
        await screenshot(`${mode}-${lightMode}`);
        await key('l','KeyL');
        assert.equal(await light(),null,`${mode}: ${lightMode} shortcut turns the light off`);
        assert.equal(await board(),before,`${mode}: ${lightMode} off pixels`);
        await key('l','KeyL');
      }
      await view('light-seamless');
      await wheel(await center(),1500,2);
      assert((await getCamera()).scale<1);
      const info=await read(`(()=>{const e=RamifiedMinigames,t=e.__test,g=t.getGame(),l=t.getLightView(),geom=t.getGeometry(),c=l.camera;
        const legal=i=>${mode==='gomoku'?'e.placeGomokuStone(g,i).changed':mode==='go'?'e.placeGoStone(g,i).changed':mode==='reversi'?'e.placeReversiDisc(g,i).changed':mode==='lianliankan'?'!!g.board.cells[i].tile':'g.bombs.some(b=>b.index===i)'};
        for(let i=0;i<g.preset.rows*g.preset.cols;i++){if(!legal(i))continue;const p={x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5};
          for(const region of l.regions){if(RamifiedLightView.equal(region.T,RamifiedLightView.IDENTITY))continue;const q=RamifiedLightView.apply(region.T,p);
            const x=geom.width/2+c.x+c.scale*((geom.lightOffsetX||0)+geom.margin+q.x*geom.size-geom.width/2),y=geom.height/2+c.y+c.scale*((geom.lightOffsetY||0)+geom.margin+q.y*geom.size-geom.height/2);
            if(x<4||y<4||x>geom.width-4||y>geom.height-4)continue;const hit=RamifiedLightView.regionAt(l.regions,q);
            if(hit&&RamifiedLightView.equal(hit.T,region.T)){window.__lightRegionBefore=l.regions;return{i,q};}}}return null})()`);
      assert(info,`${mode}: visible legal duplicate`);
      const copy=await screen(info.q.x,info.q.y);
      await press(copy);await release(copy);await delay(80);
      assert(await read(`(()=>{const g=RamifiedMinigames.__test.getGame(),i=${info.i};return ${mode==='gomoku'||mode==='go'?'g.stones.some(s=>s.index===i)':mode==='reversi'?'g.discs.some(s=>s.index===i)':mode==='lianliankan'?'g.selectedIndex===i':'!g.bombs.some(b=>b.index===i)'}})()`),`${mode}: click maps to the real cell`);
      assert(await read('window.__lightRegionBefore===RamifiedMinigames.__test.getLightView().regions'));
      await screenshot(`${mode}-copy-click`);
      await waitFor(()=>visible('#fullscreen-place-light'),5000,`${mode} placement available`);
      const dimensions=await read('(()=>{const {cols,rows}=RamifiedMinigames.__test.getGame().preset;return{cols,rows}})()');
      const edgeStart={x:dimensions.cols-.5,y:1.5},edgeEnd={x:dimensions.cols+.4,y:1.5};
      await click('#fullscreen-place-light');await place(edgeStart,true);
      assert((await light()).placing,`${mode}: explicit move tool remains active after tapping`);
      await press(await screen(edgeStart.x,edgeStart.y));await move(await screen(edgeEnd.x,edgeEnd.y));await release(await screen(edgeEnd.x,edgeEnd.y));
      assert((await light()).placing,`${mode}: explicit move tool remains active after dragging`);
      assert.equal(await read('document.querySelector("#fullscreen-place-light").getAttribute("aria-pressed")'),'true');
      await click('#fullscreen-place-light');
      assert(!(await light()).placing);
      assert.notDeepEqual(await frame(),identity,`${mode}: the lamp crossed a glued edge`);
      pointNear(await lampWorld(),edgeEnd);
      await screenshot(`${mode}-crossing`);
      await resetCamera();
      await resize(390,844);
      for(const lightMode of ['light-distinct','light-seamless','light-circle']) {
        await view(lightMode);
        await click('#fullscreen-place-light');await assertLightHintLayout(mode);
        await screenshot(`${mode}-${lightMode}-mobile`);
        await click('#fullscreen-place-light');
        assert(await read(`(()=>{const r=document.querySelector('#fullscreen-action-shell').getBoundingClientRect();return r.left>=-1&&r.right<=innerWidth+1})()`));
        if(mode==='2048') assert(await read(`(()=>{const hud=document.querySelector('#study-hud').getBoundingClientRect();return [...document.querySelectorAll('#fullscreen-action-shell button:not([hidden])')].filter(n=>n.getClientRects().length).every(n=>{const r=n.getBoundingClientRect();return r.bottom<=hud.top||r.top>=hud.bottom||r.right<=hud.left||r.left>=hud.right})})()`),'score HUD remains unobstructed');
      }
      await view('usual');
    }
    await resize(1280,900);
    await start('fide-chess','between-two-fires');
    await view('usual');
    const chessOrdinary=await board();await screenshot('fide-chess-usual');
    for(const mode of ['light-distinct','light-seamless','light-circle']) {
      await view(mode);
      if((await light()).placing)await place((await light()).point);
      await screenshot(`fide-chess-${mode}`);
      await key('l','KeyL');assert.equal(await board(),chessOrdinary,`chess: ${mode} off pixels`);
      await key('l','KeyL');
    }
    await view('light-seamless');await wheel(await center(),1500,2);
    const chessMove=await read(`(()=>{const e=RamifiedMinigames,t=e.__test,g=t.getGame(),l=t.getLightView(),geom=t.getGeometry(),c=l.camera;
      function copy(i,duplicate){const p={x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5};
        for(const {T} of l.regions){if(duplicate===RamifiedLightView.equal(T,RamifiedLightView.IDENTITY))continue;const q=RamifiedLightView.apply(T,p);
          const x=geom.width/2+c.x+c.scale*((geom.lightOffsetX||0)+geom.margin+q.x*geom.size-geom.width/2),y=geom.height/2+c.y+c.scale*((geom.lightOffsetY||0)+geom.margin+q.y*geom.size-geom.height/2);
          const hit=RamifiedLightView.regionAt(l.regions,q);if(x>4&&x<geom.width-4&&y>4&&y<geom.height-4&&hit&&RamifiedLightView.equal(hit.T,T))return q;}}
      for(const piece of g.pieces.filter(p=>p.side===g.turn)){const from=copy(piece.index,true);if(!from)continue;
        for(const m of e.fideChessLegalMovesFromIndex(g,piece.index)){const to=copy(m.to,true)||copy(m.to,false);if(to){const r=e.moveFideChessPiece(g,piece.index,m.to);if(r.changed)return {from,to,pieces:r.state.pieces};}}}return null})()`);
    assert(chessMove,'chess has visible legal copy move');
    const from=await screen(chessMove.from.x,chessMove.from.y),to=await screen(chessMove.to.x,chessMove.to.y);
    await press(from);await move(to);await release(to);await delay(400);
    assert.deepEqual(await read('RamifiedMinigames.__test.getGame().pieces'),chessMove.pieces,'chess copy move equals ordinary move');
    await screenshot('fide-chess-copy-move');await ready();
    await resize(390,844);await screenshot('fide-chess-mobile');
    await resize(1280,900);await start('connect-four','connect-four-mobius-strip');
    await view('usual');const connectOrdinary=await board();await screenshot('connect-four-usual');
    for(const mode of ['light-distinct','light-seamless','light-circle']) {
      await view(mode);if((await light()).placing)await place((await light()).point);
      await screenshot(`connect-four-${mode}`);
      await key('l','KeyL');assert.equal(await board(),connectOrdinary,`Connect Four: ${mode} off pixels`);await key('l','KeyL');
    }
    await view('light-seamless');await wheel(await center(),1500,2);
    const connectMove=await read(`(()=>{const e=RamifiedMinigames,t=e.__test,g=t.getGame(),l=t.getLightView(),geom=t.getGeometry(),c=l.camera;
      for(const i of g.holes){const expected=e.placeConnectFourToken(g,i);if(!expected.changed)continue;
        const p={x:i%g.preset.cols+.5,y:Math.floor(i/g.preset.cols)+.5};
        for(const {T} of l.regions){if(RamifiedLightView.equal(T,RamifiedLightView.IDENTITY))continue;const q=RamifiedLightView.apply(T,p);
          const x=geom.width/2+c.x+c.scale*((geom.lightOffsetX||0)+geom.margin+q.x*geom.size-geom.width/2),y=geom.height/2+c.y+c.scale*((geom.lightOffsetY||0)+geom.margin+q.y*geom.size-geom.height/2);
          const hit=RamifiedLightView.regionAt(l.regions,q);if(x>4&&x<geom.width-4&&y>4&&y<geom.height-4&&hit&&RamifiedLightView.equal(hit.T,T))return {q,tokens:expected.state.tokens};}}return null})()`);
    assert(connectMove,'Connect Four has a legal duplicate input hole');
    const hole=await screen(connectMove.q.x,connectMove.q.y);await press(hole);await release(hole);
    assert.deepEqual(await read('RamifiedMinigames.__test.getGame().tokens'),connectMove.tokens,'Connect Four uses same drop as ordinary hole');
    await screenshot('connect-four-copy-drop');await ready();
    await resize(390,844);await screenshot('connect-four-mobile');
    await resize(1280,900);await start('chinese-checkers','hex-strip-9-9');
    await view('usual');const checkersOrdinary=await board();await screenshot('chinese-checkers-usual');
    for(const mode of ['light-distinct','light-seamless','light-circle']) {
      await view(mode);if((await light()).placing)await place((await light()).point);
      await screenshot(`chinese-checkers-${mode}`);
      await key('l','KeyL');assert.equal(await board(),checkersOrdinary,`Checkers: ${mode} off pixels`);await key('l','KeyL');
    }
    await view('light-seamless');await wheel(await center(),1500,2);
    const checkersMove=await read(`(()=>{const e=RamifiedMinigames,t=e.__test,g=t.getGame(),l=t.getLightView(),geom=t.getGeometry(),c=l.camera;
      function copy(i,duplicate){const p=RamifiedLightView.cellCenter(g.preset,{x:i%g.preset.cols,y:Math.floor(i/g.preset.cols)});
        for(const {T} of l.regions){if(duplicate===RamifiedLightView.equal(T,RamifiedLightView.IDENTITY))continue;const q=RamifiedLightView.apply(T,p);
          const x=geom.width/2+c.x+c.scale*((geom.lightOffsetX||0)+geom.margin+q.x*geom.size-geom.width/2),y=geom.height/2+c.y+c.scale*((geom.lightOffsetY||0)+geom.margin+q.y*geom.size-geom.height/2);
          const hit=RamifiedLightView.regionAt(l.regions,q);if(x>4&&x<geom.width-4&&y>4&&y<geom.height-4&&hit&&RamifiedLightView.equal(hit.T,T))return q;}}
      for(const marble of g.marbles.filter(m=>m.color===g.turn)){const from=copy(marble.index,true);if(!from)continue;
        for(const [i,m] of e.chineseCheckerMoveMap(g,marble.index)){if(m.kind!=='step')continue;const to=copy(i,true)||copy(i,false);
          if(to){const r=e.placeChineseCheckerMarble(g,marble.index,i,{stepwise:true});if(r.changed)return {from,to,marbles:r.state.marbles};}}}return null})()`);
    assert(checkersMove,'Chinese Checkers has visible legal copy move');
    const checkersFrom=await screen(checkersMove.from.x,checkersMove.from.y),checkersTo=await screen(checkersMove.to.x,checkersMove.to.y);
    await press(checkersFrom);await release(checkersFrom);await press(checkersTo);await release(checkersTo);
    assert.deepEqual(await read('RamifiedMinigames.__test.getGame().marbles'),checkersMove.marbles,'checkers copy move equals ordinary move');
    await screenshot('chinese-checkers-copy-move');await ready();await resize(390,844);await screenshot('chinese-checkers-mobile');
    await resize(1280,900);await start('hex','hex-klein-bottle-5-5');
    await view('usual');const hexOrdinary=await board();await screenshot('hex-usual');
    for(const mode of ['light-distinct','light-seamless','light-circle']) {
      await view(mode);if((await light()).placing)await place((await light()).point);
      await screenshot(`hex-${mode}`);
      await key('l','KeyL');assert.equal(await board(),hexOrdinary,`Hex: ${mode} off pixels`);await key('l','KeyL');
    }
    await view('light-seamless');await wheel(await center(),1500,2);
    const hexMove=await read(`(()=>{const e=RamifiedMinigames,t=e.__test,g=t.getGame(),l=t.getLightView(),geom=t.getGeometry(),c=l.camera;
      for(let i=0;i<g.preset.rows*g.preset.cols;i++){const expected=e.placeHexTile(g,i);if(!expected.changed)continue;
        const p=RamifiedLightView.cellCenter(g.preset,{x:i%g.preset.cols,y:Math.floor(i/g.preset.cols)});
        for(const {T} of l.regions){if(RamifiedLightView.equal(T,RamifiedLightView.IDENTITY))continue;const q=RamifiedLightView.apply(T,p);
          const x=geom.width/2+c.x+c.scale*((geom.lightOffsetX||0)+geom.margin+q.x*geom.size-geom.width/2),y=geom.height/2+c.y+c.scale*((geom.lightOffsetY||0)+geom.margin+q.y*geom.size-geom.height/2);
          const hit=RamifiedLightView.regionAt(l.regions,q);if(x>4&&x<geom.width-4&&y>4&&y<geom.height-4&&hit&&RamifiedLightView.equal(hit.T,T))return {q,tiles:expected.state.tiles};}}return null})()`);
    assert(hexMove,'Hex duplicate legal cell');const hexPoint=await screen(hexMove.q.x,hexMove.q.y);
    await press(hexPoint);await release(hexPoint);assert.deepEqual(await read('RamifiedMinigames.__test.getGame().tiles'),hexMove.tiles,'Hex duplicate matches ordinary move');
    await screenshot('hex-copy-move');await resize(390,844);await screenshot('hex-mobile');
    await resize(1280,900);
    const geometryDragMedian=async(mode,id,boundary)=>{
      await start(mode,id,boundary,mode==='gomoku'?15:null);await view('light-seamless');
      if((await light()).placing)await place((await light()).point);
      await click('#fullscreen-place-light');const p=await lampWorld(),a=await screen(p.x,p.y);
      await read('RamifiedMinigames.__test.startLightRenderTiming()');await press(a);
      for(let i=0;i<32;i++)await move({x:a.x+Math.sin(i/5)*17,y:a.y+Math.cos(i/5)*17});
      await release(a);const times=(await read('RamifiedMinigames.__test.stopLightRenderTiming()')).sort((a,b)=>a-b);
      await click('#fullscreen-place-light');return times[Math.floor(times.length/2)];
    };
    const squareMedian=await geometryDragMedian('gomoku','boundary-glue-board','torus');
    const hexMedian=await geometryDragMedian('hex','classic-hex',null);
    console.log(`Large hexagonal drag median ${hexMedian.toFixed(2)} ms, square median ${squareMedian.toFixed(2)} ms`);
    assert(hexMedian<16||hexMedian<=10*squareMedian,'hexagonal drag remains in the same order of magnitude as square');
    await start('billiards','rubik-s-cube-2-2-2');await view('usual');
    const cueFixture=await read(`(()=>{const e=RamifiedMinigames,t=e.__test,n=TopologicalBilliardsNative,g=n.cloneState(t.getGame());
      const door=RamifiedLightView.buildDoors(g.preset,t).find(d=>Math.abs(d.M[1])===1),cue=g.balls.find(b=>b.kind==='cue');
      cue.tileIndex=(door.edge.row-1)*g.preset.cols+door.edge.col-1;cue.position={x:0,y:0};t.setGame(g);e.player.refreshPresentation();
      const ball=RamifiedLightView.cellCenter(g.preset,{x:cue.tileIndex%g.preset.cols,y:Math.floor(cue.tileIndex/g.preset.cols)});return {ball,pull:{x:ball.x-.3,y:ball.y-.15}};})()`);
    const ordinaryCue=await screen(cueFixture.ball.x,cueFixture.ball.y),ordinaryPull=await screen(cueFixture.pull.x,cueFixture.pull.y);
    await press(ordinaryCue);await move(ordinaryPull);const ordinaryAim=await read('RamifiedMinigames.__test.getBilliardsAim()');await release(ordinaryPull);await ready();
    const ordinaryShot=await read('TopologicalBilliardsNative.stateExport(RamifiedMinigames.__test.getGame())');
    await click('#fullscreen-undo-step');await ready();
    const billiardsOrdinary=await board();await screenshot('billiards-usual');
    for(const mode of ['light-distinct','light-seamless','light-circle']) {
      await view(mode);if((await light()).placing)await place((await light()).point);
      await screenshot(`billiards-${mode}`);await key('l','KeyL');
      assert.equal(await board(),billiardsOrdinary,`Billiards: ${mode} off pixels`);await key('l','KeyL');
    }
    await view('light-seamless');await wheel(await center(),1500,2);
    const billiardsCopy=await read(`(()=>{const t=RamifiedMinigames.__test,l=t.getLightView(),geom=t.getGeometry(),c=l.camera;
      for(const {T} of l.regions){if(Math.abs(T[1])<.5)continue;const q=RamifiedLightView.apply(T,${JSON.stringify(cueFixture.ball)});
        const x=geom.width/2+c.x+c.scale*((geom.lightOffsetX||0)+geom.margin+q.x*geom.size-geom.width/2),y=geom.height/2+c.y+c.scale*((geom.lightOffsetY||0)+geom.margin+q.y*geom.size-geom.height/2);
        const hit=RamifiedLightView.regionAt(l.regions,q);if(x>8&&x<geom.width-8&&y>8&&y<geom.height-8&&hit&&RamifiedLightView.equal(hit.T,T))return {q,end:RamifiedLightView.apply(T,${JSON.stringify(cueFixture.pull)})};}return null})()`);
    assert(billiardsCopy,'Billiards cue appears in rotated copy');
    const copiedCue=await screen(billiardsCopy.q.x,billiardsCopy.q.y),copiedPull=await screen(billiardsCopy.end.x,billiardsCopy.end.y);
    await press(copiedCue);await move(copiedPull);const copiedAim=await read('RamifiedMinigames.__test.getBilliardsAim()');
    pointNear(copiedAim.aim,ordinaryAim.aim);assert(Math.abs(copiedAim.power-ordinaryAim.power)<.015);
    await screenshot('billiards-copy-aim');await release(copiedPull);await ready();
    const copiedShot=await read('TopologicalBilliardsNative.stateExport(RamifiedMinigames.__test.getGame())');
    assert.equal(copiedShot.turn,ordinaryShot.turn);assert.equal(copiedShot.score,ordinaryShot.score);
    for(const ball of copiedShot.balls){const expected=ordinaryShot.balls.find(b=>b.id===ball.id);assert.equal(ball.tileIndex,expected.tileIndex);assert.equal(ball.active,expected.active);pointNear(ball.position,expected.position);}
    await screenshot('billiards-copy-shot');await resize(390,844);await screenshot('billiards-mobile');
    assert.deepEqual(errors,[]);
    console.log('Light view browser interactions, view preferences, screenshots and viewport checks passed');
  }finally{
    if(session){session.client.close();await stopBrowser(session.browser,session.profile);}
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

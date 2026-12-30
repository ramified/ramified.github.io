'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {startServer,launchBrowser,stopBrowser,waitFor,evaluate,mouse}=require('./math_workspace_drag_regression_test');
const screens=path.resolve(__dirname,'../implement_plan/ui_review_screens/2026-12-28-meromorphic');
async function run(){
  const server=await startServer();let session;
  try{
    session=await launchBrowser('about:blank');
    const {client}=session,errors=[],send=(method,params)=>client.send(method,params);
    const read=(fn,...args)=>evaluate(client,'('+fn.toString()+')(...'+JSON.stringify(args)+')');
    client.socket.addEventListener('message',e=>{
      const m=JSON.parse(String(e.data));
      if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    });
    for(const domain of ['Runtime','Page','Network'])await send(domain+'.enable');
    await send('Network.setBlockedURLs',{urls:['https://*']});
    await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/math_workspace.html'});
    await waitFor(()=>read(()=>!!window.MathWorkspaceObjectPanels),15000,'workspace');
    await read(()=>{
      window.api=MathWorkspaceAssetsTest;window.panels=MathWorkspaceObjectPanels;
      window.assets=()=>api.state.snapshot.assets;window.asset=n=>assets().find(a=>a.plainName===n);
      window.key=n=>api.assetKey(asset(n));
      window.panel=(n,suffix='input')=>[...panels.panels.values()].find(p=>p.definition.id===asset(n).kind+'-'+suffix&&(p.computation?.refs.asset||p.assetKey)===key(n));
      window.input=n=>panel(n).controls.querySelector('[data-function-input]');
      window.view=n=>panel(n,'view');
      window.point=(n,k)=>view(n).node.querySelector('[data-point="'+k+'"]');
      window.details=n=>view(n).node.querySelector('[data-function-details]').textContent;
      window.modify=n=>panels.open(asset(n).kind+'-input',key(n),'side',{beside:true});
      window.item=n=>document.querySelector('.workspace-asset-item[data-asset-key="'+key(n)+'"]');
    });
    async function press(key,modifiers=0,text=''){
      const symbol={'ζ':['',0],'χ':['',0],'ˢ':['',0],'_':['Minus',189],"'":['Quote',222],'-':['Minus',189],'/':['Slash',191],',':['Comma',188],'.':['Period',190],'(':['Digit9',57],')':['Digit0',48]};
      const [code,vk]=symbol[key]||[/^[a-z]$/i.test(key)?'Key'+key.toUpperCase():/^\d$/.test(key)?'Digit'+key:key,
        ({Enter:13,Tab:9,Backspace:8,Escape:27,ContextMenu:93})[key]||key.toUpperCase().charCodeAt(0)];
      for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,modifiers,windowsVirtualKeyCode:vk,
        code,...(type==='keyDown'&&text?{text}:{})});
    }
    const type=async text=>{for(const ch of text)await press(ch,0,ch);};
    async function draft(n,text){
      await read(n=>{input(n).focus();},n);
      await press('a',2);await press('Backspace');
      assert.equal(await read(n=>input(n).value,n),'');
      await type(text);
      assert.equal(await read(n=>input(n).value,n),text);
    }
    async function click(fn,...args){
      function center(el){
        el.scrollIntoView({block:'nearest'});
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height)throw new Error('Hidden control '+el.outerHTML);
        return [r.left+r.width/2,r.top+r.height/2];
      }
      const [x,y]=await evaluate(client,'('+center+')(('+fn+')(...'+JSON.stringify(args)+'))');
      await mouse(client,'mousePressed',x,y,1);await mouse(client,'mouseReleased',x,y,0);
    }
    const open=async n=>{
      await read(n=>{api.selectCanvasTab('assets');item(n).dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));},n);
      await waitFor(()=>read(n=>!!point(n,'rho1')?.getClientRects().length,n),5000,'opening '+n);
    };
    fs.mkdirSync(screens,{recursive:true});
    await send('Emulation.setDeviceMetricsOverride',{width:2100,height:950,deviceScaleFactor:1,mobile:false});
    async function capture(n,width,suffix='view',title=n+'-'+suffix){
      const rect=await read(async(n,width,suffix)=>{
        const p=panel(n,suffix);
        if(p.location!=='main')panels.move(p,'main');
        api.selectCanvasTab(p.id);api.setSplitView(false);
        document.querySelector('.math-workspace-layout').style.maxWidth='none';
        if(suffix==='input')input(n).focus();
        const el=p.node;
        el.style.width=width+'px';el.style.maxWidth='none';el.style.flex='none';el.style.height=suffix==='view'?'450px':'300px';
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const box=el.getBoundingClientRect();
        const pane=el.closest('.workspace-canvas-pane-slot').getBoundingClientRect();
        if(box.right>pane.right+1||box.bottom>pane.bottom+1)throw new Error('Clipped panel '+JSON.stringify([box,pane]));
        return {x:box.x,y:box.y,width:box.width,height:box.height,scale:1};
      },n,width,suffix);
      assert.equal(rect.width,width);
      assert.equal(await read((n,s)=>{const p=panel(n,s);return p.body.scrollWidth<=p.body.clientWidth+1&&p.renderArea.scrollWidth<=p.renderArea.clientWidth+1;},n,suffix),true);
      const shot=await send('Page.captureScreenshot',{format:'png',clip:rect,captureBeyondViewport:false});
      fs.writeFileSync(path.join(screens,title+'-'+width+'.png'),Buffer.from(shot.data,'base64'));
      await read((n,s)=>{const el=panel(n,s).node;for(const k of ['width','maxWidth','flex','height'])el.style[k]='';},n,suffix);
    }
    await read(()=>{document.querySelector('[data-assets-create]').click();});
    assert.equal(await read(()=>document.querySelector('dialog[open] [data-create-kind="meromorphic"] .workspace-asset-icon').dataset.iconVariant),'poles');
    await click(()=>document.querySelector('dialog[open] [data-create-kind="meromorphic"]'));
    const zeta='ζ(s)',weighted="−ζ'/ζ·xˢ/s";
    await waitFor(()=>read(n=>!!asset(n)&&input(n)===document.activeElement,zeta),5000,'creating ζ(s)');
    assert.deepEqual(await read(n=>[input(n).value,!!panel(n).controls.querySelector('[aria-label="Asset name"]'),
      input(n).previousElementSibling.textContent,item(n).querySelector('.workspace-asset-icon').dataset.iconVariant],zeta),[zeta,false,'Formula','poles']);
    await open(zeta);
    await click(()=>point('ζ(s)','rho1'));
    async function titles(n,tex=n){
      assert.deepEqual(await read(n=>[document.querySelector('[data-canvas-tab="'+view(n).id+'"]').ariaLabel,
        panel(n).title.textContent,item(n).querySelector('.workspace-asset-name').title,
        view(n).renderArea.lastElementChild.children[1].textContent.split(' = ')[0]],n),
        [n+' · Zeros and poles',n+' · Modify',tex,n]);
    }
    await titles(zeta);
    await draft(zeta,"-f'/f");await press('Enter');
    assert.equal(await read(n=>panel(n).message.textContent,zeta),'No function named f.');
    await draft(zeta,'−ζ′/ζ·x^s/s');await press('Enter');
    await titles(weighted,"−ζ'/ζ·x^s/s");
    await read(async()=>{await panels.importText('workspace',panels.exportText('workspace'));});
    await draft(weighted,'L(E,s)');await press('Enter');
    await titles('L(E,s)');
    await read(()=>{api.updateObjectAsset(asset('E'),{name:'E37'});});
    await titles('L(E37,s)');
    await draft('L(E37,s)',zeta);await press('Enter');
    await titles(zeta);
    await read(()=>{api.createObjectAsset('meromorphic');});
    assert.equal(await read(()=>asset('ζ(s)₂').name),'ζ(s)_{2}');
    await read(()=>{api.updateObjectAsset(asset('ζ(s)₂'),{data:{expression:'Gamma(s)'}});});
    assert.equal(await read(()=>asset('Γ(s)').autoName),'Γ(s)');
    await read(async()=>{
      await panels.importText(key('Γ(s)'),panels.exportText(key('ζ(s)')));
      api.updateObjectAsset(asset('ζ(s)₂'),{name:'g'});
      api.selectCanvasTab('assets');
    });
    await click(()=>item('ζ(s)'));
    await read(()=>item('ζ(s)').focus());await press('ContextMenu');
    await click(()=>[...document.querySelectorAll('#workspace-assets-context-menu button')].find(b=>b.textContent==='Rename'));
    await type('f');await press('Enter');
    await waitFor(()=>read(()=>!!asset('f')),3000,'Rename');
    assert.deepEqual(await read(()=>[input('f').previousElementSibling.textContent,item('f').querySelector('.workspace-asset-icon').dataset.iconName]),['f =','f']);
    await open('f');
    await click(()=>point('f','1'));
    assert.match(await read(()=>details('f')),/s = 1 · Pole of order 1, residue 1/);
    assert.deepEqual(await read(()=>[...view('f').node.querySelectorAll('[data-point]')].map(e=>[e.tabIndex,e.getAttribute('role'),e.getBBox().width,e.getBBox().height])),Array(9).fill([0,'button',40,40]));
    for(const w of [320,1280])await capture('f',w);
    async function viewport(width){
      await send('Emulation.setDeviceMetricsOverride',{width,height:950,deviceScaleFactor:1,mobile:false});
      return read(async()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const area=view('f').renderArea,svg=area.firstElementChild;
        svg.scrollIntoView({block:'center'});
        const r=svg.getBoundingClientRect();
        const axis=[...svg.querySelectorAll('line:not([stroke-dasharray])')].find(l=>l.getBBox().height>100);
        return {x:r.x,y:r.y,w:r.width,h:r.height,axis:axis?.getBBox().x,overflow:area.scrollWidth-area.clientWidth};
      });
    }
    async function swipe(x,y,dx,dy=0,touch=false){
      const finger=(type,i)=>send('Input.dispatchTouchEvent',{type,touchPoints:i==null?[]:[{x:x+dx*i,y:y+dy*i,id:1}]});
      if(touch)await finger('touchStart',0);else await mouse(client,'mousePressed',x,y,1);
      for(let i=1;i<=5;i++){
        if(touch)await finger('touchMove',i/5);else await mouse(client,'mouseMoved',x+dx*i/5,y+dy*i/5,1);
      }
      if(touch)await finger('touchEnd');else await mouse(client,'mouseReleased',x+dx,y+dy,0);
    }
    const change=expression=>read(expression=>{api.updateObjectAsset(asset('f'),{data:{expression,refs:[]}});},expression);
    const center=()=>read(()=>view('f').center);
    for(const width of [1280,320]){
      const {x,y,w,h,axis,overflow}=await viewport(width);
      assert.ok(Math.abs(axis-w/2)<=1,'imaginary axis centered on resize');
      assert.equal(overflow,0);
      const px=key=>read(k=>{const r=point('f',k).getBoundingClientRect();return r.x+r.width/2;},key);
      const dx=Math.round(5*(x+axis-await px('-2'))-w/2+4); // Bring −10 just inside the left edge.
      await swipe(await px('-2'),y+h/2,3);
      assert.equal(await read(()=>view('f').selectedPoint),'-2');
      assert.ok(Math.abs(await center())<.01);
      await read(()=>{window.summary=view('f').renderArea.lastElementChild.firstChild;});
      await swipe(await px('-4'),y+h/2,dx);
      assert.equal(await read(()=>view('f').selectedPoint),'-2','a drag starting on a marker is not a click');
      assert(await read(()=>summary.isConnected),'drag keeps the expansion DOM');
      assert(await read(()=>view('f').node.querySelector('[data-point-label="-10"]').getBoundingClientRect().left)>=x,'minus sign stays visible');
      await click(()=>point('f','-6'));
      assert.match(await read(()=>details('f')),/s = −6 · Zero of order 1.*f\(s\) = ζ′\(−6\)\(s\+6\)/);
      await swipe(x+w*.8,y+50,-dx);
      assert(await read(()=>!point('f','-6')&&view('f').selectedPoint==='-6'&&details('f').includes('ζ′(−6)')));
      await swipe(x+w*.2,y+50,dx);
      assert.equal(await read(()=>point('f','-6').querySelector('circle[stroke-dasharray]').getAttribute('stroke-opacity')),'1');
      const panned=await center();
      await change('ζ(s)^2');
      assert.equal(await center(),panned);
      assert.match(await read(()=>details('f')),/s = −6 · Zero of order 2/);
      await change('ζ(s)');
      await swipe(x+w*.8,y+50,-dx);
      await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
      await swipe(await px('-2'),y+h/2,6,0,true);
      assert((await center())<0);
      assert.equal(await read(()=>view('f').selectedPoint),'-6','a short touch drag suppresses the follow-up click');
      await swipe(x+w*.2,y+90,dx-6,0,true);
      assert(await read(()=>!!point('f','-6')));
      const old=await center();
      await swipe(x+w*.5,y+190,0,-80,true);
      assert.equal(await center(),old,'vertical swipes scroll without panning');
      const box=await viewport(width);
      await swipe(box.x+w*.8,box.y+90,-dx,0,true);
      await send('Emulation.setTouchEmulationEnabled',{enabled:false});
      assert.ok(Math.abs(await center())<.01);
      // The integer poles of Γ must not push the distant pole out of the picture.
      for(const formula of ['1/(s-7)','Γ(s)/(s-7)']){
        await change(formula);
        const seven=await viewport(width);
        assert.ok(await px('7')<seven.x+seven.w-5,'7 is in the initial window of '+formula);
      }
      await change('ζ(s)/(s-3)');
      assert.equal(await read(()=>view('f').node.querySelectorAll('[data-point="3"]').length),1,'an integer pole is drawn once');
      await change('(2s-1)(3s-1)');
      assert.equal((await viewport(width)).overflow,0);
      assert(await read(()=>{
        const label=k=>view('f').node.querySelector('[data-point-label="'+k+'"]').getBoundingClientRect();
        return label('1/3').right<label('1/2').left;
      }),'nearby rational labels are distinct');
      await change('ζ(s)');
    }
    const box=await viewport(1280);
    await swipe(box.x+box.w*.15,box.y+55,Math.round(box.w*.6));
    await click(()=>point('f','-8'));
    const offset=await center();
    assert(offset<-4);
    await viewport(320);
    assert.equal(await center(),offset);
    await click(()=>document.querySelector('[data-canvas-tab-close="'+view('f').id+'"]'));
    await open('f');
    assert.equal(await center(),0,'reopening recenters the panel');
    await read(async()=>{await panels.importText('workspace',panels.exportText('workspace'));});
    assert.equal(await center(),0);
    assert.match(await read(()=>details('f')),/s = −8 · Zero of order 1/);
    await viewport(2100);
    await click(()=>point('f','1'));
    await read(()=>{modify('f');});
    const logDerivative=()=>click(()=>panel('f').controls.querySelector('[data-insert="f′/f"]'));
    for(const [text,expected] of [['ζ(s)','ζ(s)′/ζ(s)'],['ζ(s)·x^s/s','(ζ(s)·x^s/s)′/(ζ(s)·x^s/s)'],['5s','(5s)′/(5s)']]){
      await draft('f',text);await press('Enter');
      await read(()=>input('f').setSelectionRange(0,1));
      await logDerivative();
      assert.deepEqual(await read(()=>[input('f').value,asset('f').definition,document.activeElement===input('f')]),[expected,expected,true]);
      await press('z',2);
      assert.deepEqual(await read(()=>[input('f').value,asset('f').definition]),[text,text]);
    }
    await draft('f','ζ′/');await logDerivative();
    assert.deepEqual(await read(()=>[input('f').value,asset('f').definition,panel('f').message.textContent]),['ζ′/','5s','The formula is incomplete.']);
    await draft('f','ζ′/ζ');await logDerivative();
    assert.match(await read(()=>panel('f').message.textContent),/denominator has unknown zeros/);
    await draft('f',zeta);await press('Enter');
    await click(()=>point('f','1'));
    await read(()=>{modify('g');});
    assert.equal(await read(()=>item('g').querySelector('.workspace-asset-icon').dataset.iconName),'g');
    await draft('g',"-f'/f");
    assert.equal(await read(()=>asset('g').data.expression),'ζ(s)');
    await press('Enter');
    assert.deepEqual(await read(()=>asset('g').data.refs),[await read(()=>key('f'))]);
    await open('g');
    await read(()=>point('g','rho1').focus());await press('Enter');
    assert.match(await read(()=>details('g')),/s = ρ₁ · Pole of order 1, residue −m₁/);
    assert.match(await read(()=>details('g')),/There may be other zeros\./);
    assert.equal(await read(()=>view('f').selectedPoint),'1');
    assert.match(await read(()=>['bar-rho1','1'].map(k=>{point('f',k).dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}));return details('f');})[0]),/f\(s\) = a\u0304₁\(s−ρ\u0304₁\)\^m₁/);
    for(const w of [320,1280])await capture('g',w);
    await read(()=>{modify('f');});
    await draft('f','L(E');
    assert.deepEqual(await read(()=>[assets().length,panel('f').message.textContent]),[2,'']);
    await press('Enter');
    assert.deepEqual(await read(()=>[asset('f').data.expression,panel('f').message.textContent,input('f').value]),['ζ(s)','Write L(E,s) or L(s,χ).','L(E']);
    await type(',s)');
    assert.equal(await read(()=>assets().length),2);
    await press('Enter');
    assert.deepEqual(await read(()=>[asset('E')?.isDefault,asset('f').data.refs[0],view('g').selectedPoint]),[true,await read(()=>key('E')),'rho1']);
    assert.match(await read(()=>details('f')),/Zero of order r/);
    await click(()=>point('g','1'));
    assert.match(await read(()=>details('g')),/Pole of order 1 \(if r ≠ 0\), residue −r/);
    await read(()=>{view('g').node.style.width='320px';panels.resize();});
    assert.equal(await read(()=>view('g').renderArea.scrollWidth<=view('g').renderArea.clientWidth),true);
    await read(()=>{view('g').node.style.width='';panels.resize();});
    await draft('f','L(s,χ)');await press('Enter');
    assert.equal(await read(()=>asset('χ').isDefault),true);
    assert.equal(await read(()=>view('g').selectedPoint),undefined);
    assert.deepEqual(await read(()=>[!!point('f','-1'),!!point('f','-2')]),[true,false]);
    await click(()=>panel('f').node.querySelector('[aria-label="Edit Character"]'));
    await waitFor(()=>read(()=>!!panel('χ')&&input('χ').getClientRects().length),5000,'opening hidden character');
    assert(await read(()=>!!panel('χ').controls.querySelector('[aria-label="Asset name"]')));
    assert.equal(await read(()=>input('χ').value),'4.3');
    await draft('χ','12.5');await press('Enter');
    assert.deepEqual(await read(()=>[panel('χ').message.textContent,asset('χ').data.number]),['12.5 comes from 3.2. Use 3.2.',3]);
    await draft('χ','5.2');await press('Enter');
    assert.equal(await read(()=>view('f').node.querySelectorAll('[data-point*="rho"]').length),3);
    await draft('χ','1.1');await press('Enter');
    assert.match(await read(()=>panel('χ').controls.textContent),/1\.1 gives ζ\(s\)\./);
    assert.ok(await read(()=>point('f','1')?.dataset.kind==='pole'));
    await draft('χ','12.11');await read(()=>input('χ').blur());
    assert.deepEqual(await read(()=>[!!point('f','-1'),!!point('f','-2'),!!point('g','0')]),[false,true,true]);
    assert.match(await read(()=>panel('χ').controls.textContent),/Even, order 2, real/);
    await read(()=>{modify('f');});
    await draft('f','');
    await click(()=>panel('f').node.querySelector('[data-insert="ζ(s)"]'));
    assert.equal(await read(()=>input('f').value),'ζ(s)');
    assert.equal(await read(()=>getComputedStyle(panel('f').node.querySelector('[data-insert="ζ(s)"]'),'::first-letter').textTransform),'none');
    await press('Enter');
    assert.deepEqual(await read(()=>asset('f').data.refs),[]);
    await press('z',2);
    assert.deepEqual(await read(()=>[input('f').value,asset('f').data.refs[0],!!point('g','0')]),['L(s,χ)',await read(()=>key('χ')),true]);
    await draft('f','g');await press('Enter');
    assert.match(await read(()=>panel('f').message.textContent),/Circular/);
    await press('Escape');
    await read(()=>{window.saved=panels.exportText('workspace');api.updateObjectAsset(asset('g'),{data:{expression:'Γ(s)'}});});
    assert.equal(await read(()=>!!point('g','rho1')),false);
    await read(async()=>{await panels.importText('workspace',saved);});
    assert.deepEqual(await read(()=>[input('g').value,asset('χ').data.number,!!point('g','0')]),["-f'/f",11,true]);
    const warning='Use only one L-function in a formula.';
    await read(async()=>{
      const old=JSON.parse(saved);
      old.assets.find(a=>a.name==='g').data.expression='ζ(s)·@{0}';
      await panels.importText('workspace',JSON.stringify(old));
      modify('g');
    });
    const linked=()=>read(()=>[input('g').value,view('g').message.textContent,!!point('g','rho1')]);
    assert.deepEqual(await linked(),['ζ(s)·f',warning,false]);
    await draft('g','f');await press('Enter');
    assert.deepEqual(await linked(),['f','',true]);
    await read(()=>{modify('f');});
    await draft('f',zeta);await press('Enter');
    await read(()=>{modify('g');});
    await draft('g','ζ(s)·f');await press('Enter');
    assert.deepEqual(await linked(),['ζ(s)·f','',true]);
    await read(()=>{modify('f');});
    await draft('f','L(E,s)');await press('Enter');
    assert.deepEqual(await linked(),['ζ(s)·f',warning,false]);
    await press('z',2);
    assert.deepEqual(await linked(),['ζ(s)·f','',true]);
    await read(async()=>{await panels.importText('workspace',saved);});
    await read(async()=>{
      const copy=api.createObjectAsset('meromorphic');await panels.importText(api.assetKey(copy),panels.exportText(key('g')));
    });
    assert.deepEqual(await read(()=>[asset("−f₂'/f₂").data.refs[0],asset("−f₂'/f₂").definition]),[await read(()=>key('f₂')),"-f₂'/f₂"]);
    for(const w of [320,1280])await capture('f',w,'input');
    await read(async()=>{
      const plan=await api.assetRequest('plan-delete',{refs:[asset('f')]});
      if(plan.dependents.length)throw new Error('Function would be deleted with its parent');
      api.applyAssetSnapshot(await api.assetRequest('commit-delete',{revision:plan.revision,refs:plan.selected}));
    });
    assert.equal(await read(()=>input('g').value),"-?'/?");
    assert.match(await read(()=>view('g').message.textContent),/Missing function/);
    await read(async()=>{await panels.importText('workspace',panels.exportText('workspace'));modify('g');});
    assert.equal(await read(()=>input('g').value),"-?'/?");
    await read(()=>{
      const select=panel('g').node.querySelector('[data-object-reference="ref0"]');
      select.value=key('f₂');select.dispatchEvent(new Event('change'));
    });
    assert.equal(await read(()=>input('g').value),"-f₂'/f₂");
    assert.equal(await read(()=>view('g').computation.status),'current');
    await read(()=>{api.updateObjectAsset(asset('f₂'),{name:'zeta2'});});
    assert.equal(await read(()=>input('g').value),"-zeta2'/zeta2");
    await draft('g',"-zeta2'(s)/zeta2(s)");await press('Enter');
    assert.equal(await read(()=>asset('g').data.refs[0]),await read(()=>key('zeta2')));
    await read(()=>{api.createObjectAsset('number',{name:'K'});});
    await draft('g','ζ_K(s)');await press('Enter');
    assert.deepEqual(await read(()=>[asset('K₂')?.isDefault,input('g').value,!!point('g','-1')]),[true,'ζ_K₂(s)',true]);
    await draft('g','xˢ');await press('Enter');
    assert.equal(await read(()=>details('g')),'No zeros or poles.');
    await press('z',2);
    assert.deepEqual(await read(()=>[input('g').value,!!point('g','-1')]),['ζ_K₂(s)',true]);
    await read(()=>{api.selectCanvasTab(view('g').id);});
    await draft('g','1/ζ(s)');await press('Enter');
    await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    const tap=await read(()=>{const r=point('g','rho1').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};});
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tap]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await waitFor(()=>read(()=>view('g').selectedPoint==='rho1'),3000,'touching a zero');
    assert.match(await read(()=>details('g')),/Pole of order m₁\. The residue depends on m₁\./);
    await read(()=>{
      const mj=root=>{const span=document.createElement('span');span.dataset.rendered=root;return span;};
      window.MathJax.tex2chtml=mj;window.dispatchEvent(new Event('workspace-mathjax-ready'));
    });
    assert.ok(await read(()=>[...view('g').node.querySelectorAll('[data-rendered]')].some(s=>s.dataset.rendered.startsWith('g(s)='))));
    assert.deepEqual(errors,[]);
    console.log('Meromorphic UI: icons, mouse and touch panning, axes, selection, resize, linked views, drafts, defaults, character edits, insertion, undo, cycles, save/reopen and import passed.');
  }finally{
    if(session){session.client.close();await stopBrowser(session.browser,session.profile);}
    await new Promise(resolve=>server.close(resolve));
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});

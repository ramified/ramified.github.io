'use strict';
const assert=require('node:assert/strict'),model=require('./math_workspace_sheaf_model.js');
const variety=(id,type,data)=>({kind:'variety',id,type,data});
assert.deepEqual(model.degrees(''),[]);assert.deepEqual(model.degrees('0'),[]);assert.deepEqual(model.degrees('2; 3|4'),[2,3,4]);
for(const invalid of ['100','2a','-1','1,1,1,1,1,1,1,1,1'])assert.throws(()=>model.degrees(invalid));
assert.equal(model.dimension(variety('X','complete-intersection',{degrees:'',ambientDimension:3}),[]),3);
assert.equal(model.dimension(variety('X','symmetric-product-curve',{power:0}),[]),0);
for(const [type,data]of [['abstract',{dimension:20}],['ppav-moduli',{genus:6}],['grassmannian',{r:4,n:4}],['grassmannian',{r:2,n:12}]])assert.throws(()=>model.dimension(variety('X',type,data),[]));
const X=variety('X','projective',{dimension:3}),Y=variety('Y','projective',{dimension:2}),Z=variety('Z','point',{}),f={kind:'map',id:'f',type:'ordinary',data:{domain:'variety:X',codomain:'variety:Y'}},g={kind:'map',id:'g',type:'ordinary',data:{domain:'variety:Y',codomain:'variety:Z'}},h={kind:'map',id:'h',type:'composition',data:{domain:'map:f',codomain:'map:g'}};
const assets=[X,Y,Z,f,g,h];assert.deepEqual(model.endpoints(h,assets),{domain:'variety:X',codomain:'variety:Z'});
const ids=new Map(assets.map(a=>[a.kind+':'+a.id,a.id]));assert.equal(model.project(h,ids,assets).codomainId,'Z');
g.data.domain='variety:X';assert.match(model.issues(h,assets)[0],/second map/);g.data.domain='variety:Y';
const E={kind:'sheaf',id:'E',type:'locally-free',data:{base:'variety:X'}},F={kind:'sheaf',id:'F',type:'locally-free',data:{base:'variety:Y'}},sum={kind:'sheaf',id:'S',type:'direct-sum',data:{first:'sheaf:E',second:'sheaf:F'}};
assert.ok(model.issues(sum,[...assets,E,F]).length);F.data.base='variety:X';assert.deepEqual(model.issues(sum,[...assets,E,F]),[]);
const ses={kind:'sheaf',id:'B',type:'ses-term',data:{first:'sheaf:E',second:'sheaf:F'}};
assert.deepEqual(model.sesTerms(ses.data,'B'),['sheaf:E','B','sheaf:F']);
assert.deepEqual(model.references(ses),['sheaf:E','sheaf:F']);
for (const [i,role] of model.sesRoles.entries()){
  const term={...ses,data:{...ses.data,role}};
  assert.equal(model.sesTerms(term.data,'B')[i],'B');
  assert.equal(model.base(term,[...assets,E,F]),'variety:X');
  assert.deepEqual(model.issues(term,[...assets,E,F]),[]);
  assert.match(model.issues(term,[...assets,E,{...F,data:{base:'variety:Y'}}])[0],/same base/);
}
assert.match(model.issues({...ses,data:{...ses.data,role:'other'}},[...assets,E,F])[0],/term/);
const cachedSes={...ses.data,workspaceSheafComplex:{payload:{id:'B',construction:{type:'ses-term'}}}};
assert.deepEqual(model.editedData(ses,'ses-term',{...cachedSes,role:'sub'}).workspaceSheafComplex.payload,{id:'B'});
const self={kind:'sheaf',id:'T',type:'self-direct-sum',data:{parent:'sheaf:E',multiplicity:'2',workspaceSheafComplex:{payload:{id:'T2',construction:{type:'self-direct-sum',multiplicity:'2'}}}}};
assert.ok(model.editedData(self,self.type,self.data).workspaceSheafComplex.payload.construction);
assert.deepEqual(model.editedData(self,self.type,{...self.data,multiplicity:'3'}).workspaceSheafComplex.payload,{id:'T2'});
assert.equal(self.data.workspaceSheafComplex.payload.construction.multiplicity,'2');
const embedding={kind:'map',id:'i',type:'ordinary',data:{domain:'variety:Z',codomain:'variety:Y'}},geometryAssets=[...assets,embedding];
for(const type of ['ideal-sheaf','normal-bundle','conormal-bundle','relative-tangent','relative-cotangent']){
  const geo={kind:'sheaf',id:'N',type,data:{map:'map:i'}};
  assert.match(model.issues(geo,geometryAssets)[0],/Confirm the geometric hypotheses/);
  geo.data.workspaceSheafComplex={payload:{construction:{type}}};
  assert.deepEqual(model.issues(geo,geometryAssets),[],'legacy saved geometry remains usable');
  geo.data.confirmed=false;
  assert.match(model.issues(geo,geometryAssets)[0],/Confirm the geometric hypotheses/,'cached constructions must not override an explicit unchecked box');
  geo.data.confirmed=true;
  assert.deepEqual(model.issues(geo,geometryAssets),[]);
}
assert.match(model.issues({kind:'sheaf',id:'bad-normal',type:'normal-bundle',data:{map:'map:f',confirmed:true}},assets)[0],/negative codimension/,'confirmation does not bypass dimension constraints');
assert.deepEqual(model.tensorParents({first:'sheaf:E',second:'sheaf:F'}),['sheaf:E','sheaf:F'],'legacy binary input remains readable');
assert.deepEqual(model.tensorParents({parents:[]}),[]);
assert.deepEqual(model.tensorExponents({parents:['sheaf:E','sheaf:F'],exponents:[' +02 ','0']}),['2','0']);
assert.throws(()=>model.tensorExponents({parents:['sheaf:E'],exponents:['']}),/complete exponent/);
assert.throws(()=>model.tensorExponents({parents:Array(7).fill('sheaf:E')}),/at most 6/);
assert.equal(model.base({kind:'sheaf',id:'unit',type:'tensor',data:{parents:[],base:'variety:X'}},assets),'variety:X');
assert.deepEqual(model.issues({kind:'sheaf',id:'unit',type:'tensor',data:{parents:[],base:'variety:X'}},assets),[]);
assert.deepEqual(model.issues({kind:'sheaf',id:'one',type:'tensor',data:{parents:['sheaf:E'],exponents:['3']}},[...assets,E]),[]);
assert.ok(model.issues({kind:'sheaf',id:'mixed',type:'tensor',data:{parents:['sheaf:E','sheaf:other']}},[...assets,E,{...F,id:'other',data:{base:'variety:Y'}}]).length,'check the base of every factor');
for(let n=1;n<=6;n++)for(let k=1;k<=n;k++){
  const expected=Array(n+1).fill(0n);expected[k]=1n;
  assert.deepEqual(model.projectiveSchurCohomology(n,Array(k).fill(1),'cotangent'),expected,'Bott recovers every Hodge row on projective space');
}
assert.deepEqual(model.projectiveSchurCohomology(1,[2],'cotangent'),[0n,3n],'Sym^2 Omega_P1 = O(-4)');
assert.deepEqual(model.projectiveSchurCohomology(2,[2],'tangent'),[27n,0n,0n],'Sym^2 T_P2 has 27 sections');
assert.deepEqual(model.projectiveSchurCohomology(2,[2,1],'tangent'),[35n,0n,0n],'S_(2,1) T_P2 = T_P2(3)');
assert.deepEqual(model.projectiveSchurCohomology(2,[2,2],'cotangent'),[0n,0n,10n],'S_(2,2) Omega_P2 = O(-6)');
assert.deepEqual(model.projectiveSchurCohomology(2,[2],'cotangent'),[0n,0n,0n],'singular shifted weights are acyclic');
assert.deepEqual(model.projectiveSchurCohomology(2,[1,1,1],'cotangent'),[0n,0n,0n],'too many rows give the zero bundle');
assert.throws(()=>model.projectiveSchurCohomology(3,[1,2],'tangent'));
model.setDivisorBasisProvider(()=>[{id:'H1'},{id:'H2'}]);
assert.deepEqual(model.divisorCoefficients({base:'variety:X',divisorCoefficients:{H1:' -02 / 4 ',H2:'0'}},assets),{H1:'-1/2'});
assert.deepEqual(model.divisorCoefficients({base:'variety:X',divisorCoefficients:{old:'0'}},assets),{});
for(const value of ['', '-', '2/', '1/0','2.5'])assert.throws(()=>model.divisorCoefficients({base:'variety:X',divisorCoefficients:{H1:value}},assets));
assert.throws(()=>model.divisorCoefficients({base:'variety:X',divisorCoefficients:{old:'2'}},assets),/unavailable/);
model.setDivisorBasisProvider(undefined);
// Run the workspace constructors and rule engine without mounting a browser.
{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const read=file=>fs.readFileSync(path.join(__dirname,'math_workspace',file),'utf8');
  const source=read('sources/js/sheaf_complex_calculator.js');
  const input=read('build/editors/sheaf_input_panel.mjs'),panels=read('build/editors/class_panels.mjs');
  const overview=read('build/editors/object_panels.mjs'),build=read('build/build.mjs');
  const engine=source.slice(0,source.lastIndexOf('})();'))+
    build.slice(build.indexOf('function __workspaceProjectionLayout'),build.indexOf('function __workspaceSetProjectionReadOnly'))+
    overview.slice(overview.indexOf('const __workspaceAutoPlaced'),overview.indexOf('__editor.setAssetAdapter'))+
    input.slice(input.indexOf('function __workspaceMaterializeSheaves'),input.indexOf('let __workspaceFullInput'))+
    panels.slice(panels.indexOf('function workspaceNextStep'),panels.indexOf('function workspaceStepCard'))+
    panels.slice(panels.indexOf('function workspaceTopProducts'),panels.indexOf('function workspaceProductFields'))+
    panels.slice(panels.indexOf('let workspaceShowSteps'),panels.lastIndexOf('`'));
  const check=()=>{
    const assets=[];
    function add(kind,id,type,data,name=id){
      const dependencies=model.references({kind,id,type,data}).map(k=>assets.find(a=>__workspaceAssetKey(a)===k));
      assets.push({kind,id,type,data,name,dependencies});
    }
    add('variety','S','complete-intersection',{dimension:2,degrees:'4',ambientDimension:3});
    add('variety','x','point',{dimension:0});
    add('variety','C','curve',{dimension:1,genus:2});
    for(const [id,domain] of [['i','x'],['j','C']]){
      add('map',id,'ordinary',{domain:'variety:'+domain,codomain:'variety:S'});
      add('sheaf','I'+domain,'ideal-sheaf',{map:'map:'+id,confirmed:true},'I_'+domain);
    }
    add('sheaf','L','twist',{base:'variety:S',twist:1});
    add('sheaf','T','tensor',{parents:['sheaf:Ix','sheaf:L']});
    add('sheaf','B','ses-term',{first:'sheaf:IC',second:'sheaf:Ix'});
    add('sheaf','A','ses-term',{first:'sheaf:B',second:'sheaf:Ix',role:'sub'});
    add('sheaf','D','ses-term',{first:'sheaf:IC',second:'sheaf:B',role:'quotient'});
    add('sheaf','TS','tangent',{base:'variety:S'},'T_S');
    function project(){
      const ids=new Map(assets.map(a=>[__workspaceAssetKey(a),'workspace-asset-'+a.kind+'-'+a.id]));
      const of=kind=>assets.filter(a=>a.kind===kind).map(a=>model.project(a,ids,assets));
      state.varieties=of('variety');state.sheaves=of('sheaf');state.maps=of('map');state.sequences=[];
      __workspaceMaterializeSheaves(assets,ids);
      refreshConstructedObjects();
    }
    function result(id){
      const a=state.sheaves.find(a=>a.__workspaceAssetKey==='sheaf:'+id),g=geometryFromVariety(baseVarietyForSheaf(a));
      return state.lastResult=buildResult(g,sheafFromObject(a,g));
    }
    // Replay the native recompute on restore between steps, without UI side effects.
    renderResult=refreshExport=normalizeControlVisibility=setRecomputeBusy=()=>{};
    inputIsModifyMode=()=>true;
    const adapter=__editor.wrap({apply:project});
    function reproject(id){
      adapter.apply({assets},{kind:'sheaf',id},null,{cardType:'characteristic-steps'});
      state.activeSheafId='workspace-asset-sheaf-'+id;
      runRecompute(state.recomputeJobId);
    }
    function steps(id,target){
      state.activeSheafId='workspace-asset-sheaf-'+id;
      state.homologyRulePasses=DEFAULT_HOMOLOGY_RULE_PASSES;
      refs.classStepOncePerRule={checked:false};refs.classStepUseCache={checked:false};
      state.classStepSession=createClassStepSession(result(id),target,null,target);
      let next;
      while((next=workspaceNextStep(state.classStepSession))){
        assert(next.stepHistory.length<15);
        state.classStepSession=next;
        if(id==='B')reproject(id);
        else runRecompute(state.recomputeJobId);
        assert.equal(state.classStepSession,next,'unchanged projection retains the completed steps');
        const lines=next.stepHistory.at(-1).rules.map(([latex])=>latex);
        assert.equal(new Set(lines).size,lines.length);
      }
      const history=state.classStepSession.stepHistory;
      assert.equal(workspaceNextStep(state.classStepSession),null);
      assert.equal(new Set(history.map(entry=>entry.value)).size,history.length);
      const last=history.at(-1);
      undoLastClassStep({silent:true});
      assert.equal(workspaceNextStep(state.classStepSession).stepHistory.at(-1).value,last.value);
      return [...history,last];
    }
    project();
    state.homologyRulePasses=MAX_HOMOLOGY_RULE_PASSES;
    const classes=id=>result(id).classRows.slice(0,2).map(row=>row.plain).join(' | ');
    assert.equal(classes('Ix'),'1 + [p] | 1 - [p]');
    assert.equal(result('T').classRows[1].plain,'1 + H + [p]');
    assert.equal(classes('B'),'1 - [C] + 1/2*[C]^2 | 2 - [C]');
    assert.equal(classes('A'),classes('IC'));
    assert.equal(classes('D'),classes('Ix'));
    workspaceExportScope='classes';
    refs.classBracketDisplay={checked:false};refs.classTermOnly={checked:false};refs.classTermIndex={value:'2'};
    for (const [mode,pattern] of [['total',/total/],['term',/i=2/],['bracket',/bracket/]]) {
      refs.classTermOnly.checked=mode==='term';
      refs.classBracketDisplay.checked=mode==='bracket';
      result('TS');
      for (const format of ['latex','plain']) assert.match(adapter.io('export',format),pattern);
    }
    refs.classBracketDisplay.checked=false;
    workspaceExportScope='hodge';
    state.lastResult.hodge=buildHodgeNumbers(state.lastResult.geometry);
    for (const format of ['latex','plain']) assert.match(adapter.io('export',format),/Sheaf Calculator: Hodge numbers/);
    workspaceExportScope='step-classes';
    const tangent=steps('TS','chern').at(-1);
    for (const format of ['latex','plain']) assert.match(adapter.io('export',format),/step-by-step formula/);
    assert.equal(tangent.value,'1 + 24\\,[p]');
    assert(tangent.rules.some(([latex,label])=>latex==='{H}^{2}=4\\,[p]' && !label));
    const todd=steps('TS','todd');
    assert.equal(todd.at(-1).value,'1 + 2\\,[p]');
    assert.equal(steps('IC','mukai').at(-1).value,'1 - [C] + 2\\,[p]');
    assert.deepEqual(todd[2].rules.map(([latex])=>latex.split('=')[0]),['\\operatorname{td}_{1}(T_S)','\\operatorname{td}_{2}(T_S)']);
    const point=steps('Ix','character');
    assert.match(point[1].value,/ch.*I_x/);
    assert.match(point[2].rules[0][0],/0\\to I_x/);
    assert(point[3].rules.some(([,label])=>label==='GRR'));
    assert(point.at(-1).rules.some(([latex,label])=>label==='rank' && latex==='r(\\mathcal{O}_{x})=1'));
    assert(!point.some(entry=>entry.rules?.some(([,label])=>label==='you')),'generated pushforward is automatic');
    assert(!point.some(entry=>entry.rules?.some(([,label])=>['Identification','simplify','computed chart'].includes(label))));
    assert.equal(point.at(-1).value,'1 - [p]');
    assert.match(steps('B','character')[2].rules[0][0],/I_C\\to B\\to I_x/);
    const geometry=geometryFromVariety(state.varieties[0]);
    const rows=()=>workspaceTopProducts(geometry,baseHomologyClassDefinitions(geometry).find(d=>d.id===HOMOLOGY_POINT_CLASS));
    const square=()=>rows().find(r=>r.plain==='[C]^2');
    assert.equal(rows().length,3);
    assert.equal(rows().find(r=>r.known).value,'4');
    workspaceSaveProduct(geometry,square(),'-3/2');
    for(const raw of ['-','1/','1/0','1.2'])assert.throws(()=>workspaceSaveProduct(geometry,square(),raw));
    assert.equal(square().value,'-3/2');
    workspaceSaveProduct(geometry,square(),'0');assert.equal(square().value,'0');
    workspaceSaveProduct(geometry,square(),'');assert(!square().rule);
    workspaceSaveProduct(geometry,square(),'2');
    assets[0].properties={homology:geometry.homology};
    reproject('B');
    assert.equal(state.classStepSession,null,'a changed homology rule invalidates the session');
    state.homologyRulePasses=MAX_HOMOLOGY_RULE_PASSES;
    assert.equal(result('IC').classRows[0].plain,'1 - [C]');
    const curve=steps('IC','chern');
    assert.equal(curve.at(-1).value,'1 - [C]');
    const rules=curve.flatMap(entry=>entry.rules||[]);
    assert.deepEqual(rules.filter(([,label])=>label==='you').map(([latex])=>latex),['{[C]}^{2}=2\\,[p]']);
    for (const formula of ['c_{1}(C)=-2\\,[p]','c_{1}(S)=0','\\operatorname{td}_{1}(S)=\\frac{1}{2}\\,c_{1}(S)']) {
      assert(rules.some(([latex])=>latex===formula),formula);
    }
    assert(!rules.some(([latex])=>latex.includes('{H}^{2}')),'omit unused top-degree relations');

    // Both embeddings come from the left. Only the explicit sequence is visible.
    for(const id of ['A','D','L','T'])assets.splice(assets.findIndex(a=>a.id===id),1);
    // The browser supplies scene-pixel widths, independent of the current zoom.
    refs.canvasLabels={querySelectorAll:()=>[],append(){}};
    document.createElement=()=>({style:{},append(){},replaceChildren(){},remove(){},offsetWidth:42});
    options.inlineAssetMath=name=>name;
    function layout(){
      project();
      __workspaceArrangeSheafOverview(assets);
      return Object.fromEntries([...visibleCanvasVarieties(),...visibleCanvasSheaves()].map(a=>[a.__workspaceAssetKey.split(':')[1],a]));
    }
    const view=layout();
    assert(view.IC.labelX<view.B.labelX && view.B.labelX<view.Ix.labelX);
    assert(view.B.labelY<view.S.labelY && view.x.labelY===view.S.labelY);
    assert(view.x.labelY<view.C.labelY && view.x.labelX<view.S.labelX);
    assert.equal(view.x.labelX,view.C.labelX);
    assert.equal(visibleCanvasMaps().length,4);
    assert.equal(canvasOverviewLabels(880,280).filter(l=>l.objectKind==='map').length,2);
    for(const a of assets)if(view[a.id])a.viewPosition={x:view[a.id].labelX,y:view[a.id].labelY,auto:true};
    assets.find(a=>a.id==='Ix').viewPosition={x:.85,y:.23};
    assets[0].viewPosition={x:.45,y:.39};
    add('sheaf','TC','tangent',{base:'variety:C'});
    add('variety','z','point',{dimension:0});
    add('map','k','ordinary',{domain:'variety:z',codomain:'variety:C'});
    const more=layout();
    assert.equal(more.TC.labelY,more.C.labelY-80/280,'stay in the row above C when the point occupies the first spot');
    assert.equal(more.TC.labelX,more.C.labelX-90/880,'S blocks the upper right, so use the upper left');
    assert(more.z.labelX>more.S.labelX);
    for (const id of ['C','x','B','IC']) assert.deepEqual([more[id].labelX,more[id].labelY],[view[id].labelX,view[id].labelY]);
    assert.deepEqual([more.Ix.labelX,more.Ix.labelY,more.S.labelX,more.S.labelY],[.85,.23,.45,.39]);
    assets.length=0;
    for(const id of ['X','Y'])add('variety',id,'projective',{dimension:2});
    const pair=layout();
    assert(pair.X.labelX<pair.Y.labelX && pair.X.labelY===pair.Y.labelY);
    add('variety','Z','product',{first:'variety:X',second:'variety:Y'});
    add('map','q','ordinary',{domain:'variety:Z',codomain:'variety:X'});
    for(const id of ['X','Z'])add('sheaf','T'+id,'tangent',{base:'variety:'+id});
    const projection=layout();
    assert(projection.Z.labelX===projection.X.labelX && projection.Z.labelY<projection.X.labelY);
    assert(projection.TZ.labelY<projection.Z.labelY && projection.TX.labelY>projection.X.labelY);
    add('map','r','ordinary',{domain:'variety:X',codomain:'variety:Z'});
    const cycle=layout();
    assert.notEqual(cycle.X.labelY,cycle.Z.labelY);

    assets.length=0;
    const dx=90/880, dy=80/280;
    add('variety','X','projective',{dimension:2});
    assets.at(-1).viewPosition={x:.5,y:.5};
    for (const id of ['A','R','L','B']) add('sheaf',id,'structure',{base:'variety:X'});
    const neighbours=layout();
    assert.deepEqual(['A','R','L','B'].map(id=>[neighbours[id].labelX,neighbours[id].labelY]),
      [[.5,.5-dy],[.5+dx,.5-dy],[.5-dx,.5-dy],[.5,.5+dy]]);
    // A wide label two steps away can obstruct the immediate neighbour.
    assets[2].viewPosition={x:.5+2*dx,y:.5-dy};
    const drawn={dataset:{workspaceAssetKey:'sheaf:R'},offsetWidth:140,querySelector:()=>true};
    refs.canvasLabels.querySelectorAll=selector=>selector==='[data-workspace-asset-key]'?[drawn]:[];
    assert.equal(layout().L.labelX,.5-dx);
    drawn.offsetWidth=77;
    assert.equal(layout().L.labelX,.5+dx);
  };
  vm.runInNewContext(engine+'('+check.toString()+')();\n})();',{
    model,assert,performance,__workspaceSceneCanonical:{width:880,height:280},options:{},__editor:{extendAssetAdapter(wrap){this.wrap=wrap;}},__workspaceAssetKey:a=>a.kind+':'+a.id,window:{MathWorkspaceSheafModel:model},document:{addEventListener(){},getElementById(){return null;}}
  });
}
console.log('Sheaf model: characteristic classes, step history, top products, exact sequences, CI parsing, range boundaries, composition endpoints, dependent bases and saved construction invalidation passed.');


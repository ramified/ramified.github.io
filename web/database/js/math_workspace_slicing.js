(function (root) {
  'use strict';
  const places = root.MathWorkspacePlaces || (typeof require === 'function' ? require('./math_workspace_places.js') : null);
  const rings = root.MathWorkspaceRings || (typeof require === 'function' ? require('./math_workspace_rings.js') : null);
  const tropical = root.MathWorkspaceTropical || (typeof require === 'function' ? require('./math_workspace_tropical.js') : null);
  const labels = { frame: 'Frame', polytope: 'Polytope', sphere: 'Sphere', point: 'Coordinate point', vector: 'Vector', roots: 'Roots', lattice: 'Lattice', voronoi: 'Voronoi cell', formula: 'Equations', tropical: 'Tropical polynomial', weyl: 'Weyl chambers', character: 'Formal character', cone: 'Rational cone', fan: 'Fan' };
  const kinds = Object.keys(labels), keyOf = a => a ? a.kind + ':' + a.id : '';
  const clone = value => JSON.parse(JSON.stringify(value));
  const subtypes = Object.fromEntries(kinds.map(kind => [kind, [[kind, labels[kind]]]]));
  subtypes.polytope = [['regular-polytope','Regular polytope'],['simplex','Simplex'],['fan-polytope','Polytope of a fan']];
  subtypes.place = [['place','Place']];
  const nativeTypes = { polytope: 'regular-polytope', sphere: 'sphere', point: 'point', vector: 'vector', roots: 'root-set', lattice: 'lattice', voronoi: 'voronoi-diagram', formula: 'formula-set', tropical: 'tropical-polynomial', weyl: 'weyl-chambers', character: 'character', cone: 'toric-cone', fan: 'toric-fan', matrix: 'matrix', lie: 'dynkin-type' };
  const regularFamilies = ['regular-simplex','hypercube','cross-polytope','dodecahedron','icosahedron','24-cell','120-cell','600-cell'];
  const fanPresets = ['affine-space','projective-space','weighted-projective-space'];
  const numberFieldLabel = 'Number field';
  const sUnitLabel = 'S-unit lattice';
  const chooseNumberField = 'Choose a number field.';
  const searchNumberField = 'Searching LMFDB…';
  const numberFieldDegreeIssue = 'Number field degree must be 2–8.';
  const numberFieldDimensionIssue = 'Number field degree must match the ambient dimension. Existing coordinates were preserved.';
  let kernel = null;
  function setKernel(value) { kernel = value; }
  function math(action, value) { if (!kernel) throw new Error('The slicing mathematics adapter is not ready.'); return kernel(action, value); }
  function number(value, label = 'Coordinate') {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const s = String(value ?? '').trim(), part = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?';
    if (!new RegExp('^' + part + '(?:\\s*/\\s*' + part + ')?$', 'i').test(s)) throw new Error(label + ' must be a finite number or fraction.');
    const [a,b] = s.split('/').map(Number), result = b === undefined ? a : a/b;
    if (!Number.isFinite(result)) throw new Error(label + ' must be finite.');
    return result;
  }
  function dimension(value = 4) { const n = Number(value); if (!Number.isSafeInteger(n) || n < 2) throw new Error('Ambient dimension must be an integer at least 2.'); return n; }
  const identity = n => Array.from({length:n},(_,r)=>Array.from({length:n},(_,c)=>r===c?1:0));
  function vector(value, n, label = 'Vector') {
    if (!Array.isArray(value) || value.length !== n) throw new Error(label + ' must have exactly ' + n + ' coordinates.');
    return value.map(x=>number(x,label));
  }
  function rows(value, n, label = 'Matrix', fullRank = false) {
    if (!Array.isArray(value) || value.length !== n) throw new Error(label + ' must have exactly ' + n + ' rows.');
    const result = value.map(row=>vector(row,n,label));
    if (fullRank && !independent(result)) throw new Error(label + ' must be invertible. The previous data is unchanged.');
    return result;
  }
  function independent(matrix) {
    const a = matrix.map(row=>row.slice()), n=a.length;
    const max = Math.max(...a.flat().map(Math.abs)); if (!max) return false;
    for (let c=0;c<n;c++) {
      let pivot=c; for (let r=c+1;r<n;r++) if (Math.abs(a[r][c])>Math.abs(a[pivot][c])) pivot=r;
      if (Math.abs(a[pivot][c]) <= max*1e-12) return false;
      [a[c],a[pivot]]=[a[pivot],a[c]];
      for(let r=c+1;r<n;r++) { const f=a[r][c]/a[c][c]; for(let j=c;j<n;j++) a[r][j]-=f*a[c][j]; }
    }
    return true;
  }
  function choice(value, allowed, fallback, label) { const result=value??fallback; if(!allowed.includes(result)) throw new Error('Unsupported '+label+'.'); return result; }
  function tropicalDefaults(n, convention) {
    const indices=Array.from({length:n},(_,i)=>i+1), variables=indices.map(i=>'x_'+i);
    return [
      convention+'(0,'+indices.map(i=>'x'+i).join(',')+')',
      convention+'{0, '+variables.join(', ')+'}',
      'p^0 + '+indices.map(i=>'u'+i).join(' + '),
      '0 ⊕ '+variables.join(' ⊕ ')
    ];
  }
  const weightLattice = d => d?.basisMode==='dynkin' && d.dynkinLatticeKind==='weight';
  const planar = a => a.kind==='character' || a.kind==='lattice' && weightLattice(a.data);
  function lieRank(value) {
    const n=Number(value);
    if(!Number.isSafeInteger(n)||n<0) throw new Error('Invalid Lie rank.');
    return n;
  }
  const superscripts='⁰¹²³⁴⁵⁶⁷⁸⁹', diagramName=a=>a?.plainName||a?.name;
  const editPowers=text=>text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g,s=>'^'+[...s].map(d=>superscripts.indexOf(d)).join(''));
  const powerText=n=>String(n).replace(/\d/g,d=>superscripts[d]);
  const characterText=(data,assets)=>data.expression.replace(/S_\{(\d+)\}/g,(token,i)=>{
    const a=referencedAsset(assets,data.diagrams[i],'young');
    return a?'S_'+diagramName(a):token;
  })||'0';
  function parseCharacter(text,{family,rank},assets=[],ids=[]) {
    if(!family) return 'Choose a Lie type.';
    const hint=rank===2?'Write it like V(1, 2) − M(0, 1).':'Use V(…) or M(…) with whole numbers.';
    const diagrams=[], edits=[];
    let pos=0;
    function take(re) {
      re.lastIndex=pos;
      const match=re.exec(text);
      if(match) pos=re.lastIndex;
      return match;
    }
    function power(s) {
      const n=Number(s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g,d=>superscripts.indexOf(d)));
      if(!(n>=1&&n<=12)) throw Error('Use a power from 1 to 12.');
      return n;
    }
    function factor() {
      take(/\s*/y);
      const start=pos, term=take(/([VM])\s*\(([^()]*)\)/iy);
      let node;
      if(term) {
        const op=term[1].toUpperCase(), args=term[2].replaceAll('−','-');
        const weight=args.trim()?args.split(',').map(s=>/^\s*[+-]?\s*\d+\s*$/.test(s)?Number(s.replace(/\s/g,'')):NaN):[];
        if(!weight.every(Number.isSafeInteger)) throw Error(hint);
        if(weight.length!==rank) throw Error(family[0]+rank+' needs '+rank+' number'+(rank===1?'':'s')+' in '+op+'( ).');
        if(op==='V'&&weight.some(x=>x<0)) throw Error('V(λ) needs a dominant weight.');
        node={op,weight,start,end:pos};
      } else {
        const head=take(/(?:([SΛ])\^?(\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)|S_([^()]+))?\s*\(/y);
        if(!head) throw Error(hint);
        node={start,op:head[1]||'()'};
        if(head[2]) {
          node.n=power(head[2]);
          edits.push([start,pos,head[1]+powerText(node.n)+'(']);
          node.rows=node.op==='S'?[node.n]:Array(node.n).fill(1);
        } else if(head[3]) {
          const name=head[3].trim(), index=/^\{(\d+)\}$/.exec(name);
          const a=index?referencedAsset(assets,ids[index[1]],'young'):assets.find(a=>a.kind==='young'&&diagramName(a)===name);
          if(!a) throw Error('No Young diagram '+name+'.');
          if(a.type==='generalized') throw Error('Choose a partition.');
          if(!diagrams.includes(keyOf(a))) diagrams.push(keyOf(a));
          edits.push([start,pos,'S_{'+diagrams.indexOf(keyOf(a))+'}(']);
          node.op='S_λ'; node.rows=a.data.rows;
        }
        node.args=[sum()];
        if(!take(/\s*\)/y)) throw Error(hint);
        node.end=pos;
      }
      const suffix=take(/\^?(\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+)/y);
      if(suffix) {
        node={op:'⊗ⁿ',n:power(suffix[1]),args:[node],start,end:pos};
        edits.push([suffix.index,pos,powerText(node.n)]);
      }
      return node;
    }
    function sum() {
      const args=[];
      let sign=take(/\s*([+−-])/y);
      do {
        take(/\s*/y);
        const start=pos, count=take(/(\d+)\s*[⊗*]?/y), c=Number(count?.[1]??1)*(sign&&sign[1]!=='+'?-1:1);
        if(!Number.isSafeInteger(c)) throw Error('This expression is too large.');
        const factors=[factor()];
        while(take(/\s*[⊗*]/y)) factors.push(factor());
        const product=factors.length===1?factors[0]:{op:'⊗',args:factors,start:factors[0].start,end:pos};
        args.push(count||sign?{op:'scale',c,args:[product],start:sign?.index??start,end:pos}:product);
      } while((sign=take(/\s*([+−-])/y)));
      return args.length===1?args[0]:{op:'+',args,start:args[0].start,end:pos};
    }
    try {
      if(!text.trim()||text.trim()==='0') return {op:'+',args:[],start:0,end:text.length,expression:'',diagrams};
      const tree=sum();
      if(text.slice(pos).trim()) return hint;
      for(const [a,b,replacement] of edits.reverse()) text=text.slice(0,a)+replacement+text.slice(b);
      return {...tree,diagrams,expression:text.trim().replace(/\s+/g,' ').replaceAll('*','⊗').replaceAll('-','−')};
    } catch(e) { return e instanceof RangeError?'This expression is too large.':e.message; }
  }
  const characterMemo=new Map();
  function characterTerms(asset,assets) {
    const {lattice,expression,diagrams,basis,shown}=asset.data;
    const parent=referencedAsset(assets,lattice,'lattice'), lie=referencedAsset(assets,parent?.data.lie,'lie')?.data;
    const tree=parseCharacter(expression,lie||{},assets,diagrams);
    if(typeof tree==='string') return {tree:null,terms:[],note:tree};
    const key=JSON.stringify([lie,basis,tree]);
    if(!characterMemo.has(key)) {
      if(characterMemo.size>=16) characterMemo.delete(characterMemo.keys().next().value);
      characterMemo.set(key,expression?math('character',{lie,tree,basis}):{terms:[]});
    }
    const result=characterMemo.get(key);
    const terms=(result.terms||[]).map(t=>{
      const view=shown[t.module+t.weight];
      return {...t,on:view?.on??true,...(view&&view.coefficient!==t.coefficient?{shown:view.coefficient}:{})};
    });
    return {tree,...result,terms};
  }
  function normalize(kind,type,source={}) {
    if (kind==='variety' && type==='toric') return { dimension:String(source.dimension??4), fan:String(source.fan||''), cone:String(source.cone||'') };
    if(!subtypes[kind]?.some(([value])=>value===type)) throw new Error('Unsupported slicing asset subtype.');
    if(kind==='place') return places.normalize(source);
    if(kind==='character') {
      const shown={};
      for(const [key,value] of Object.entries(source.shown||{})) if(/^[VM]/.test(key)&&Number.isSafeInteger(value?.coefficient))
        shown[key]={on:value.on!==false,coefficient:value.coefficient};
      return {ambientDimension:lieRank(source.ambientDimension??2),lattice:String(source.lattice||''),expression:String(source.expression||''),
        diagrams:(source.diagrams||[]).map(String),basis:choice(source.basis,['V','M'],'V','character basis'),shown};
    }
    const n=kind==='lattice'&&weightLattice(source)?lieRank(source.ambientDimension??4)
      :dimension(source.ambientDimension??source.position?.length??source.basis?.length??4), base={ambientDimension:n};
    // A new blank editor has a bounded allocation. Larger supplied mathematical data is preserved.
    const defaults = () => { if(n>256) throw new Error('Supply explicit data for a space of dimension greater than 256.'); return identity(n); };
    const zero = () => { if(n>256) throw new Error('Supply explicit coordinates for this dimension.'); return Array(n).fill(0); };
    if(kind==='frame') return {...base,...(source.dual===true?{dual:true}:{}),position:vector(source.position??zero(),n,'Frame point'),basis:rows(source.basis??defaults(),n,'Frame basis',true)};
    if(kind==='polytope') {
      if(type==='fan-polytope') {
        const coefficients=source.coefficients??[];
        if(!Array.isArray(coefficients)||!coefficients.every(Number.isSafeInteger)) throw new Error('Supply integer coefficients.');
        return {...base,fan:String(source.fan||''),coefficients:coefficients.slice()};
      }
      const family=choice(source.family,regularFamilies,'hypercube','regular polytope family'), scale=number(source.scale??1,'Scale');
      if(scale<=0) throw new Error('Scale must be positive.');
      if(type==='regular-polytope' && (['dodecahedron','icosahedron'].includes(family)&&n!==3 || ['24-cell','120-cell','600-cell'].includes(family)&&n!==4)) throw new Error('This regular polytope family requires its original ambient dimension.');
      return {...base,scale,...(type==='regular-polytope'?{family}:{})};
    }
    if(kind==='sphere') { const radius=number(source.radius??1,'Radius'); if(radius<=0) throw new Error('Radius must be positive.'); return {...base,center:vector(source.center??zero(),n,'Sphere center'),radius}; }
    if(kind==='point') return {...base,position:vector(source.position??zero(),n,'Point')};
    if(kind==='vector') return {...base,vector:vector(source.vector??defaults()[0],n),label:String(source.label||'v')};
    if(kind==='roots'||kind==='weyl') return {...base,lie:String(source.lie||''),...(kind==='roots'?{rootSignMode:choice(source.rootSignMode,['all','positive','simple'],'all','root sign mode')}:{})};
    if(kind==='lattice') {
      const basisMode=choice(source.basisMode,['matrix-input','matrix-object','dynkin','lmfdb-field','s-units','graph-cycles'],'matrix-input','lattice construction');
      if(basisMode==='graph-cycles') return {...base,basisMode,graph:String(source.graph||'')};
      if(basisMode==='matrix-input') return {...base,basisMode,basisRows:rows(source.basisRows??defaults(),n,'Lattice basis',true)};
      if(basisMode==='matrix-object') return {...base,basisMode,matrix:String(source.matrix||'')};
      if(basisMode==='dynkin') return {...base,basisMode,lie:String(source.lie||''),dynkinLatticeKind:choice(source.dynkinLatticeKind,['root','weight'],'root','Dynkin lattice')};
      const field={...base,basisMode,numberField:String(source.numberField||''),lmfdbQuery:String(source.lmfdbQuery||''),lmfdbField:source.lmfdbField?clone(source.lmfdbField):null};
      if(basisMode==='s-units') {
        if(!Array.isArray(source.places??[])) throw new Error('Supply place references.');
        return {...field,places:[...new Set((source.places??[]).map(String).filter(Boolean))],sUnitResult:source.sUnitResult?clone(source.sUnitResult):null};
      }
      return {...field,embeddingCoordinateMode:choice(source.embeddingCoordinateMode,['raw','minkowski'],'raw','embedding coordinates')};
    }
    if(kind==='voronoi') return {...base,lattice:String(source.lattice||''),point:String(source.point||'')};
    if(kind==='formula') { const formula=String(source.formula??'x1^2 + x2^2 <= 1').trim(); if(!formula) throw new Error('Enter a formula.'); return {...base,formula}; }
    if(kind==='tropical') {
      const tropicalConvention=choice(source.tropicalConvention,['max','min'],'max','tropical convention');
      if(source.tropicalInput==null&&n>256) throw new Error('Supply explicit data for a space of dimension greater than 256.');
      const tropicalInput=String(source.tropicalInput??tropicalDefaults(n,tropicalConvention)[0]).trim();
      if(!tropicalInput) throw new Error('Enter a tropical polynomial.');
      // The notation belongs to the polynomial, so that the panel and every view write it alike.
      const tropicalNotationMode=choice(source.tropicalNotationMode,['u','affine','tropical'],'u','tropical notation');
      return {...base,tropicalInput,tropicalConvention,...(tropicalNotationMode==='u'?{}:{tropicalNotationMode})};
    }
    if(kind==='cone') {
      if(source.constructionMode==='dual') return {...base,constructionMode:'dual',cone:String(source.cone||'')};
      const generators=source.generators??[];
      if(!Array.isArray(generators)) throw new Error('Supply a list of cone generators.');
      const ids=new Set();
      return {...base,generators:generators.map((g,i)=>{
        const id=String(g.id||'ray-'+(i+1)); if(ids.has(id)) throw new Error('Ray IDs must be unique.'); ids.add(id);
        vector(g.coordinates,n,'Ray');
        return {id,label:String(g.label||'v_'+(i+1)),coordinates:g.coordinates.map(String)};
      }),...(source.characterLattice?{characterLattice:String(source.characterLattice)}:{})};
    }
    if(kind==='fan') {
      const constructionMode=choice(source.constructionMode,['preset','cone-list'],'preset','fan construction');
      if(!Array.isArray(source.cones??[])) throw new Error('Supply cone references.');
      return {...base,constructionMode,...(constructionMode==='preset'?{preset:choice(source.preset,fanPresets,'projective-space','fan preset')}:{cones:[...new Set(source.cones??[])].map(String)}),characterLattice:String(source.characterLattice||'')};
    }
    throw new Error('Unsupported slicing asset kind.');
  }
  const isAsset=a=>!!a&&(kinds.includes(a.kind)||a.kind==='place'||a.kind==='variety'&&a.type==='toric');
  function resize(asset, next) {
    if(planar(asset)) return normalize(asset.kind,asset.type,{...asset.data,ambientDimension:next});
    const n=dimension(next),old=asset.data.ambientDimension,d=clone(asset.data);
    if(n>8) throw new Error('The current input editor supports dimensions 2–8.');
    if(asset.kind==='tropical'&&old<=256) {
      const mode=tropicalDefaults(old,d.tropicalConvention).indexOf(d.tropicalInput);
      if(mode!==-1) d.tropicalInput=tropicalDefaults(n,d.tropicalConvention)[mode];
    }
    const resizeVector=(v,label,nonzero=x=>Math.abs(number(x))>1e-12)=>{ if(n<old&&v.slice(n).some(nonzero)) throw new Error(label+' has nonzero coordinates outside the new space. Supply replacement data explicitly.'); return Array.from({length:n},(_,i)=>v[i]??0); };
    if(d.position) d.position=resizeVector(d.position,'Point'); if(d.center) d.center=resizeVector(d.center,'Center'); if(d.vector) d.vector=resizeVector(d.vector,'Vector'); if(d.latticePoint) d.latticePoint=resizeVector(d.latticePoint,'Lattice point');
    for(const field of ['basis','basisRows']) if(d[field]) {
      if(n<old&&d[field].some((row,r)=>row.some((x,c)=>(r>=n||c>=n)&&Math.abs(number(x)-(r===c?1:0))>1e-12))) throw new Error('The basis uses discarded coordinates. Supply a replacement basis explicitly.');
      d[field]=Array.from({length:n},(_,r)=>Array.from({length:n},(_,c)=>d[field][r]?.[c]??(r===c?1:0)));
    }
    // Rays are rational. Check the numerator's significand without rounding to a float.
    const nonzeroRay=x=>/[1-9]/.test(String(x).split('/')[0].split(/[eE]/)[0]);
    if(d.generators) d.generators=d.generators.map(g=>({...g,coordinates:resizeVector(g.coordinates,'Ray',nonzeroRay)}));
    d.ambientDimension=n; return normalize(asset.kind,asset.type,d);
  }
  const inputType=a=>a?.kind==='variety'&&a.type==='toric'?'toric-variety-input':a?.kind+'-input';
  const renderable=a=>a?.kind!=='place'&&(isAsset(a)||a?.kind==='matrix');
  // The boolean is the side of the lattice. Ordinary geometry can live on either side.
  function toricSide(asset,assets,seen=new Set()) {
    if(!asset||seen.has(asset)) return;
    seen.add(asset);
    const d=asset.data, side=key=>toricSide(assets.find(a=>keyOf(a)===key),assets,seen);
    if(asset.kind==='cone') return d.constructionMode==='dual'?!side(d.cone):false;
    if(asset.kind==='fan') return d.constructionMode==='cone-list'&&!!side(d.cones[0]);
    if(asset.type==='fan-polytope') return !side(d.fan);
    if(asset.kind==='variety'&&asset.type==='toric') return side(d.fan||d.cone);
  }
  // Collection uses the renderer's dependency and dimension rules, without
  // resizing source records or admitting an invalid object into the scene.
  function fitsFrame(asset,frame,assets) {
    if(!renderable(asset)||frame?.kind!=='frame') return false;
    try {
      const dual=asset.kind==='frame'?!!asset.data.dual:toricSide(asset,assets);
      if(dual!=null&&dual!==!!frame.data.dual) return false;
      if(issues(frame,assets).length||issues(asset,assets).length) return false;
      const data=materialize(asset,assets).data;
      return (asset.kind==='variety'?Number(data.dimension):data.ambientDimension??data.rows)===frame.data.ambientDimension;
    } catch(_) { return false; }
  }
  function references(asset) {
    const d=asset.data||{}, result=[];
    const add=(field,kind,label,optional=false,many=false)=>result.push({field,kind,label,optional,many});
    if(['roots','weyl'].includes(asset.kind)||asset.kind==='lattice'&&d.basisMode==='dynkin') add('lie','lie','Lie type');
    if(asset.kind==='matrix'&&d.construction) result.push({field:'construction.lie',kind:'lie',label:'Lie type'});
    if(asset.kind==='matrix') add('field','field','Coefficient ring',true);
    if(asset.kind==='lattice'&&d.basisMode==='graph-cycles') add('graph','dual-graph','Graph');
    if(asset.kind==='dual-graph') add('source','mosaic-diagram','Mosaic Diagram',true);
    if(asset.kind==='mosaic-diagram') add('space','mosaic-space','Mosaic space');
    if(asset.kind==='lattice'&&d.basisMode==='matrix-object') add('matrix','matrix','Basis matrix');
    if(asset.kind==='lattice'&&['lmfdb-field','s-units'].includes(d.basisMode)) add('numberField','field',numberFieldLabel,true);
    if(asset.kind==='lattice'&&d.basisMode==='s-units') add('places','place','Places',true,true);
    if(asset.kind==='place') add('field','field',numberFieldLabel,true);
    if(asset.kind==='character'||asset.kind==='voronoi') add('lattice','lattice','Lattice');
    if(asset.kind==='character') add('diagrams','young','Diagram',true,true);
    if(asset.kind==='voronoi') add('point','point','Cell center');
    if(asset.type==='fan-polytope') add('fan','fan','Fan');
    if(asset.kind==='fan'&&d.constructionMode==='cone-list') add('cones','cone','Maximal cones',false,true);
    if(d.constructionMode==='dual') add('cone','cone','Dual of');
    else if(['fan','cone'].includes(asset.kind)) add('characterLattice','lattice','Character lattice',true);
    if(asset.kind==='variety'&&asset.type==='toric') { add('fan','fan','Fan',!!d.cone); add('cone','cone','Affine cone',!!d.fan); }
    return result;
  }
  const readRef=(data,path)=>path.split('.').reduce((x,k)=>x?.[k],data);
  function refKeys(asset) { return references(asset).flatMap(spec=>spec.many?readRef(asset.data,spec.field)||[]:[readRef(asset.data,spec.field)]).filter(Boolean); }
  const referencedAsset = (assets,key,kind) => key ? assets.find(a=>a.kind===kind&&keyOf(a)===key) : undefined;
  const {isNumberField}=places;
  function parseNumberFieldPolynomial({numberFieldSymbol:symbol,numberFieldPolynomial:polynomial}) {
    // Parse in the Ring's generator, then serialize the expanded polynomial in x for the proxy.
    const invalid=()=>new Error('Cannot parse the number field polynomial in '+symbol+'.');
    const token=/\s+|(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[\p{L}_][\p{L}\p{N}_]*|[+*/^()\-]/uy;
    const tokens=[];
    while(token.lastIndex<polynomial.length) {
      const match=token.exec(polynomial);
      if(!match) throw invalid();
      if(match[0].trim()) tokens.push(match[0]);
    }
    let i=0;
    const peek=()=>tokens[i];
    const take=value=>{
      if(peek()!==value) return false;
      i++;
      return true;
    };
    const trim=coeffs=>{
      while(coeffs.length>1&&coeffs.at(-1)===0) coeffs.pop();
      if(!coeffs.every(Number.isFinite)) throw invalid();
      return coeffs;
    };
    const multiply=(a,b)=>{
      if(a.length+b.length>66) throw new Error(numberFieldDegreeIssue);
      const result=Array(a.length+b.length-1).fill(0);
      a.forEach((value,j)=>b.forEach((other,k)=>{result[j+k]+=value*other;}));
      return trim(result);
    };
    const literal=value=>/^[\d.]/.test(value||'');
    function primary() {
      if(take('(')) {
        const value=sum();
        if(!take(')')) throw invalid();
        return value;
      }
      if(take(symbol)) return [0,1];
      if(literal(peek())) return trim([Number(tokens[i++])]);
      throw invalid();
    }
    function signedPower() {
      if(take('+')) return signedPower();
      if(take('-')) return signedPower().map(value=>-value);
      const base=primary();
      if(!take('^')) return base;
      const parenthesized=take('('), exponent=tokens[i++];
      if(!/^\d+$/.test(exponent||'') || (parenthesized&&!take(')'))) throw invalid();
      if(base.length===1) return trim([base[0]**Number(exponent)]);
      if(Number(exponent)>64) throw new Error(numberFieldDegreeIssue);
      let result=[1];
      for(let power=0;power<Number(exponent);power++) result=multiply(result,base);
      return result;
    }
    function product() {
      let value=signedPower();
      while(['*','/',symbol,'('].includes(peek())) {
        if(take('/')) {
          const divisor=signedPower();
          if(divisor.length!==1||!divisor[0]) throw invalid();
          value=trim(value.map(coefficient=>coefficient/divisor[0]));
        } else {
          take('*');
          value=multiply(value,signedPower());
        }
      }
      return value;
    }
    function sum() {
      let value=product();
      while(peek()==='+'||peek()==='-') {
        const sign=tokens[i++]==='+'?1:-1, right=product();
        value=trim(Array.from({length:Math.max(value.length,right.length)},(_,j)=>(value[j]??0)+sign*(right[j]??0)));
      }
      return value;
    }
    const coeffs=sum();
    if(i!==tokens.length) throw invalid();
    return {n:coeffs.length-1,coeffs,query:numberFieldPolynomialQuery(coeffs)};
  }
  function numberFieldPolynomialQuery(coeffs) {
    return coeffs.map((coefficient,n)=>{
      if(!coefficient) return '';
      const magnitude=Math.abs(coefficient);
      return (coefficient<0?'-':'+')+(n&&magnitude===1?'':magnitude)+(n?'x':'')+(n>1?'^'+n:'');
    }).reverse().join('').replace(/^\+/,'')||'0';
  }
  function numberFieldLatticeSource(asset,assets) {
    const d=asset.data;
    const ring=referencedAsset(assets,d.numberField,'field');
    if(!isNumberField(ring)) {
      const cached=!d.numberField&&d.lmfdbField;
      return cached ? {cached,issue:Number(cached.degree)===d.ambientDimension?'':numberFieldDimensionIssue} : {issue:chooseNumberField};
    }
    let polynomial;
    try {
      if(d.basisMode==='s-units') {
        const coeffs=places.coefficients(ring.data);
        polynomial={n:coeffs.length-1,coeffs,query:numberFieldPolynomialQuery(coeffs)};
      } else polynomial=parseNumberFieldPolynomial(ring.data);
    }
    catch(error) { return {issue:error.message}; }
    const {n,query}=polynomial;
    const cached=query===d.lmfdbQuery&&d.lmfdbField?.degree===n ? d.lmfdbField : null;
    const issue=n<2||n>8 ? numberFieldDegreeIssue : d.basisMode!=='s-units'&&n!==d.ambientDimension ? numberFieldDimensionIssue : '';
    return {...polynomial,cached,issue,ring};
  }
  const embeddingCache=new Map();
  function numberFieldEmbeddings(poly) {
    if(!kernel) return null;
    const key=poly.join(',');
    if(!embeddingCache.has(key)) {
      if(embeddingCache.size>=64) embeddingCache.delete(embeddingCache.keys().next().value);
      const signature=math('number-field-embeddings',poly);
      if(!signature) return null;
      embeddingCache.set(key,signature);
    }
    return embeddingCache.get(key);
  }
  function placeSource(asset,assets) {
    const ring=referencedAsset(assets,asset.data.field,'field');
    let field;
    if(isNumberField(ring)&&asset.data.placeType!=='finite') {
      try { field=numberFieldEmbeddings(places.coefficients(ring.data)); }
      catch(error) { return {data:asset.data,ring,issue:error.message}; }
    }
    return {...places.resolve(asset.data,ring,field),ring,embeddings:field?.embeddings?.[asset.data.placeType]};
  }
  function sUnitSource(asset,assets) {
    const source=numberFieldLatticeSource(asset,assets);
    if(source.issue||!source.ring) return {...source,issue:source.issue||chooseNumberField};
    try {
      const polynomial=source.coeffs;
      const field=source.cached?.coeffs?.length===polynomial.length&&
        source.cached.coeffs.every((value,i)=>value===polynomial[i])?source.cached:null;
      const signature=field||numberFieldEmbeddings(polynomial);
      const r1=signature?.r1??(polynomial.length===3?(BigInt(polynomial[1])**2n-4n*BigInt(polynomial[0])>0n?2:0):null);
      const infinite=r1==null?null:(polynomial.length-1+r1)/2;
      const selected=[], seen=new Set();
      const rank=infinite==null?null:infinite-1+asset.data.places.length;
      for(const key of asset.data.places) {
        const place=referencedAsset(assets,key,'place');
        if(place?.data.field!==asset.data.numberField||place.data.placeType!=='finite') {
          return {...source,polynomial,rank,issue:'Choose finite Places of this number field.'};
        }
        const {data,issue}=placeSource(place,assets);
        if(issue) return {...source,polynomial,rank,issue:(place.plainName||place.name||'Place')+' · '+issue};
        const id=data.p+':'+data.factor.join(',');
        if(seen.has(id)) return {...source,polynomial,rank,issue:'Choose distinct finite places.'};
        seen.add(id); selected.push({p:data.p,factor:data.factor,e:data.e,f:data.f});
      }
      const issue=rank!=null&&(rank<2||rank>8)?`S-unit rank ${rank} is outside 2–8.`:'';
      const inputs=field?{version:1,polynomial,places:selected,field}:null;
      const result=inputs&&JSON.stringify(inputs)===JSON.stringify(asset.data.sUnitResult?.inputs)?asset.data.sUnitResult:null;
      return {...source,cached:field,polynomial,selected,rank,infinite,inputs,result,issue};
    } catch(error) { return {...source,issue:error.message}; }
  }
  function sUnitStatus(source) {
    const {rank,infinite,selected,result,issue}=source;
    if(issue) return issue;
    if(!result) return places.searching;
    const labels=[...Array.from({length:infinite},(_,i)=>'∞'+places.subscript(i+1)),
      ...selected.map((_,i)=>'𝔭'+places.subscript(i+1))];
    return `rank ${rank}, S = {${labels.join(', ')}}, ${result.certified?'certified':'not certified'}`;
  }
  function derivedDimension(asset,assets) {
    const {kind,data}=asset;
    const from = (key,kind,field) => {
      const source=referencedAsset(assets,key,kind);
      return source ? {n:source.data[field],source:kind,sourceKey:key} : null;
    };
    if(['roots','weyl'].includes(kind)||kind==='lattice'&&data.basisMode==='dynkin') return from(data.lie,'lie','rank');
    if(kind==='lattice'&&data.basisMode==='graph-cycles'){
      const {rank}=tropical.source(asset,assets);
      return rank==null?null:{n:rank,source:'graph-cycles',sourceKey:data.graph};
    }
    if(kind==='lattice'&&data.basisMode==='lmfdb-field') {
      const {n}=numberFieldLatticeSource(asset,assets);
      return n==null ? null : {n,source:'field',sourceKey:data.numberField};
    }
    if(kind==='lattice'&&data.basisMode==='s-units') {
      const {rank}=sUnitSource(asset,assets);
      return {n:rank,source:'s-units',sourceKey:data.numberField};
    }
    if(kind==='lattice'&&data.basisMode==='matrix-object') {
      const matrix=referencedAsset(assets,data.matrix,'matrix');
      if(!matrix) return null;
      const {construction,rows,cols}=matrix.data;
      // A Lie basis matrix materializes as rank × rank without using its stored entries.
      const n=construction ? referencedAsset(assets,construction.lie,'lie')?.data.rank : rows===cols ? rows : null;
      return n==null ? null : {n,source:'matrix',sourceKey:data.matrix};
    }
    if(asset.type==='fan-polytope') return from(data.fan,'fan','ambientDimension');
    if(data.constructionMode==='dual') return from(data.cone,'cone','ambientDimension');
    if(kind==='character'||kind==='voronoi') return from(data.lattice,'lattice','ambientDimension');
    if(['fan','cone'].includes(kind)) {
      const lattice=from(data.characterLattice,'lattice','ambientDimension');
      if(lattice) return lattice;
    }
    if(kind==='fan'&&data.constructionMode==='cone-list'&&data.cones.length) {
      const cones=data.cones.map(key=>referencedAsset(assets,key,'cone'));
      if(cones.some(cone=>!cone)) return null;
      const n=cones[0].data.ambientDimension;
      // A mixed list still controls the dimension row, but has no common n.
      return {n:cones.every(cone=>cone.data.ambientDimension===n)?n:null,source:'cones',sourceKey:data.cones.join(',')};
    }
    return null;
  }
  function closure(selected,assets) {
    const found=new Map(),missing=[],visiting=new Set(),get=k=>assets.find(a=>keyOf(a)===k);
    function visit(key) {
      if(visiting.has(key)) { missing.push('Cyclic asset reference: '+key); return; }
      if(found.has(key)) return;
      const asset=get(key); if(!asset) { missing.push('Missing asset: '+key); return; }
      found.set(key,asset); visiting.add(key);
      for(const spec of references(asset)) {
        const value=readRef(asset.data,spec.field),keys=spec.many?value||[]:[value];
        if(!keys.length&&!spec.optional) missing.push(spec.label+' is required.');
        for(const k of keys) {
          if(!k&&spec.optional) continue;
          if(spec.field==='numberField'&&!isNumberField(get(k))) continue; // The lattice reports the actionable issue.
          if(!k||get(k)?.kind!==spec.kind) missing.push((asset.plainName||asset.name||asset.kind)+': choose '+spec.label+'.');
          else visit(k);
        }
      }
      visiting.delete(key);
    }
    selected.filter(Boolean).forEach(visit);
    return {assets:[...found.values()],missing};
  }
  function issues(asset,assets,native=true,requireBasis=false) {
    const result=closure([keyOf(asset)],assets),missing=result.missing.slice(),get=k=>assets.find(a=>keyOf(a)===k);
    for(const a of result.assets) {
      let d=a.data;
      // Board rows do not give an ambient dimension for the graph drawn on it.
      if(a.kind==='dual-graph'||a.kind==='mosaic-diagram')continue;
      if(d.basisMode==='graph-cycles'){
        missing.push(...tropical.issues(a,assets));
        continue;
      }
      if(a.kind==='matrix') { try { d=materialize(a,assets).data; } catch(error) { missing.push(error.message); } }
      const numberField=a.kind==='lattice'&&d.basisMode==='lmfdb-field' ? numberFieldLatticeSource(a,assets) : null;
      const sUnits=a.kind==='lattice'&&d.basisMode==='s-units' ? sUnitSource(a,assets) : null;
      const n=a.kind==='matrix'?d.rows:d.ambientDimension, derived=numberField||sUnits?null:derivedDimension(a,assets);
      if(a.kind==='place') { const {issue}=placeSource(a,assets); if(issue&&!(issue==='Computing embeddings…'&&!native)) missing.push(issue); }
      if(a.kind==='character'&&!weightLattice(get(d.lattice)?.data)) missing.push((a.plainName||labels.character)+' needs a weight lattice.');
      if(native&&[n,derived?.n].some(value=>value!=null&&(value<2&&!planar(a)||value>8))) missing.push((a.plainName||a.kind)+': this slicing calculator supports dimensions 2–8; the asset is unchanged.');
      if(a.kind==='matrix'&&native) {
        if(d.rows!==d.cols) missing.push('The slicing matrix source requires a square matrix.');
        if(!['real','rational','integer','complex'].includes(d.dataType)) missing.push('The slicing renderer requires real numeric matrix entries.');
        if(!d.construction) { try { rows(d.entries,d.rows,'Matrix'); } catch(e) { missing.push(e.message); } }
      }
      for(const spec of references(a)) for(const key of (spec.many?readRef(d,spec.field)||[]:[readRef(d,spec.field)])) {
        const parent=get(key); if(!parent) continue;
        if(parent.kind==='lie') {
          if(parent.data.rank!==n) missing.push('Lie rank must match the chosen coordinate realization dimension ('+n+').');
          if(!['A','B','C','D','E6','E7','E8','F4','G2'].includes(parent.data.family)||parent.data.family==='D'&&n<2) missing.push('This Lie type is unsupported by the slicing renderer.');
        } else if(a.kind!=='variety'&&!['field','place','young'].includes(parent.kind)) {
          let p=parent;
          if(a.kind!=='character') try { p=materialize(parent,assets); } catch(_) {}
          if((p.data.ambientDimension??p.data.rows)!==n) missing.push('Referenced assets must have the same ambient dimension. Their coordinates were preserved.');
        }
      }
      if(a.kind==='lattice'&&d.basisMode==='matrix-object'&&get(d.matrix)) {
        // The lattice itself draws the column span. Its dependents need a basis.
        try {
          const basis=rows(materialize(get(d.matrix),assets).data.entries,n,'Lattice basis');
          if((requireBasis||keyOf(a)!==keyOf(asset))&&!independent(basis)) missing.push('This construction requires an invertible lattice basis.');
        } catch(e) { missing.push(e.message); }
      }
      if(numberField) {
        if(numberField.issue) missing.push(numberField.issue);
        else if(native&&!numberField.cached) missing.push(searchNumberField);
      }
      if(sUnits) {
        if(sUnits.issue) missing.push(sUnits.issue);
        else if(native) {
          if(!sUnits.result) missing.push(places.searching);
          else if(sUnits.result.error) missing.push(sUnits.result.error);
          else if(sUnits.result.basisRows.length!==sUnits.rank||!independent(sUnits.result.basisRows)) {
            missing.push('Found '+sUnits.result.basisRows.length+' independent S-units within the search budget.');
          }
        }
      }
      if(a.kind==='variety'&&a.type==='toric'&&d.fan&&d.cone) missing.push('Choose a fan or an affine cone for this toric variety.');
    }
    return [...new Set(missing)];
  }
  function inputIssues(asset,assets) { return issues(asset,assets).filter(message=>!(asset.kind==='lattice'&&asset.data.basisMode==='lmfdb-field'&&[chooseNumberField,searchNumberField].includes(message))&&!(asset.kind==='fan'&&message==='Maximal cones is required.')); }
  const duals=new Map();
  function materialize(asset,assets) {
    if(asset.data.basisMode==='graph-cycles'){
      const {graph,rank}=tropical.source(asset,assets);
      if(!graph||rank<2||rank>8)return asset;
      const jacobian=tropical.jacobian(graph.data);
      return {...asset,jacobian,data:{...asset.data,ambientDimension:rank,basisRows:jacobian.basisRows}};
    }
    if(asset.data.constructionMode==='dual') {
      const inputs=closure([asset.data.cone],assets);
      if(inputs.missing.length||!inputs.assets.length) throw new Error(inputs.missing[0]||'Choose a cone.');
      const key=keyOf(asset),signature=JSON.stringify(inputs.assets.map(a=>[keyOf(a),a.data]));
      if(duals.get(key)?.signature!==signature) {
        const source=materialize(inputs.assets[0],assets).data;
        const value=math('dual-cone',source);
        duals.set(key,{signature,value:{...value,ambientDimension:source.ambientDimension}});
      }
      return {...asset,data:{...asset.data,...duals.get(key).value}};
    }
    if(asset.kind==='character') {
      let {terms,note,tree}=characterTerms(asset,assets);
      while(tree?.op==='()') tree=tree.args[0];
      if(!tree?.rows&&!['⊗','⊗ⁿ'].includes(tree?.op)) tree=null;
      return {...asset,data:{...asset.data,ambientDimension:Math.max(2,asset.data.ambientDimension),terms,note,tree}};
    }
    if(planar(asset)&&asset.data.ambientDimension<2) return {...asset,data:{...asset.data,ambientDimension:2}};
    if(asset.kind==='lattice'&&asset.data.basisMode==='s-units') {
      const {result}=sUnitSource(asset,assets);
      if(result?.basisRows) return {...asset,data:{...asset.data,basisRows:result.basisRows}};
    }
    if(asset.kind==='matrix'&&asset.data.construction) {
      const lie=referencedAsset(assets,asset.data.construction.lie,'lie');
      if(!lie) throw new Error('Choose a Lie type for this matrix.');
      const n=lie.data.rank;
      if(n<2||n>8) throw new Error('Lie basis matrices currently support rank 2–8.');
      const entries=math('lie-matrix',{lie:lie.data,basis:asset.data.construction.basis}).map(row=>row.map(String));
      return {...asset,data:{...asset.data,rows:n,cols:n,entries,dataType:'real'}};
    }
    if(asset.kind==='matrix'&&asset.data.field) {
      const field=assets.find(a=>keyOf(a)===asset.data.field&&a.kind==='field');
      if(!field)throw new Error('Choose an existing coefficient Ring asset for this matrix.');
      if(rings.matrixUnsupported(field.data))throw new Error('Matrices over '+rings.fieldLabel(field.data)+' are not computed here. Use SageMath.');
      return {...asset,data:{...asset.data,...field.data}};
    }
    if(asset.kind==='variety'&&asset.type==='toric') {
      const parent=assets.find(a=>keyOf(a)===(asset.data.fan||asset.data.cone));
      if(parent) return {...asset,data:{...asset.data,dimension:String(parent.data.ambientDimension)}};
    }
    return asset;
  }
  const polytopes=new Map();
  function fanPolytope(asset,assets) {
    const fan=referencedAsset(assets,asset.data.fan,'fan');
    if(!fan) return null;
    const inputs=closure([asset.data.fan],assets);
    if(inputs.missing.length) return null;
    const key=keyOf(asset), name=asset.plainName||asset.name;
    const signature=JSON.stringify([inputs.assets.map(a=>a.data),asset.data.coefficients,name]);
    if(polytopes.get(key)?.signature!==signature) {
      const value=math('fan-polytope',{fan,assets:inputs.assets,coefficients:asset.data.coefficients,name});
      polytopes.set(key,{signature,value});
    }
    return polytopes.get(key).value;
  }
  function context(computation,assets,definition) {
    const selected=[...Object.values(computation.refs).filter(v=>typeof v==='string'&&v),...(computation.refs.nodes||[])];
    const result=closure(selected,assets),missing=result.missing.slice(),objects={};
    for(const spec of definition.slots||[]) {
      const asset=assets.find(a=>keyOf(a)===computation.refs[spec.id]);
      if(!asset&&!spec.optional) missing.push('Choose '+spec.label+'.');
      else if(asset&&(!(spec.kinds||[spec.kind]).includes(asset.kind)||spec.subtype&&asset.type!==spec.subtype)) missing.push('Choose a compatible '+spec.label+'.');
    }
    for(const asset of result.assets) { objects[keyOf(asset)]=asset; missing.push(...issues(asset,assets,true,definition.id==='lattice-character')); }
    if(!missing.length) for(const asset of result.assets) if(asset.type==='fan-polytope') {
      const issue=fanPolytope(asset,assets)?.issue;
      if(issue) missing.push(issue);
    }
    const frame=assets.find(a=>keyOf(a)===computation.refs.frame);
    if(definition.id==='lattice-character') {const lattice=assets.find(a=>keyOf(a)===computation.refs.lattice),point=assets.find(a=>keyOf(a)===computation.refs.point);if(lattice&&point&&lattice.data.ambientDimension!==point.data.ambientDimension)missing.push('The point and lattice must have the same ambient dimension.');}
    if(frame) for(const key of computation.refs.nodes||[]) {
      const asset=assets.find(a=>keyOf(a)===key); if(!asset) continue;
      try {const data=materialize(asset,assets).data,n=asset.kind==='variety'?Number(data.dimension):data.ambientDimension??data.rows;
      if(n!==frame.data.ambientDimension) missing.push('Frame and source objects must have the same ambient dimension.');}catch(error){missing.push(error.message);}
    }
    return {objects,missing:[...new Set(missing)],signature:JSON.stringify([computation.refs,result.assets.map(a=>[keyOf(a),a.type,a.name,a.data])])};
  }
  // Import into a temporary graph. Allocation and publication belong to the workspace store.
  function prepareImport(value, normalizeObject) {
    if(!value||typeof value!=='object'||Array.isArray(value)) throw new Error('Supply a slicing experiment or an asset JSON object.');
    const records=[],layers=[],ids=new Map(); let serial=0,frame='',nodes=[];
    const add=(kind,type,data,name,key)=>{ const item={kind,type,data:normalizeObject(kind,type,data),name:String(name||labels[kind]||kind),id:key||'import-'+(++serial)}; records.push(item); return keyOf(item); };
    const normal=a=>add(a.kind,a.type||a.kind,a.data,a.name,a.id);
    if(value.module!=='higher-dimensional-slice-explorer') {
      if(!isAsset(value)&&value.kind!=='matrix') throw new Error('This is not a supported slicing asset.');
      if(!value.data||typeof value.data!=='object') throw new Error('The imported asset has no mathematical data.');
      if(value.dependencies!=null&&!Array.isArray(value.dependencies)) throw new Error('Dependencies must be an array of assets.');
      for(const dependency of value.dependencies||[]) {
        if(!dependency.id||!dependency.data||!(isAsset(dependency)||['matrix','lie','field','young','dual-graph','mosaic-diagram','mosaic-space'].includes(dependency.kind))) throw new Error('Invalid slicing dependency.');
        normal(dependency);
      }
      const primary=normal({...value,id:'import-primary'});
      if(new Set(records.map(keyOf)).size!==records.length) throw new Error('Duplicate dependency IDs.');
      return {records,primary,frame,nodes,layers,legacy:false};
    }
    if(value.version!==1) throw new Error('Unsupported slicing experiment version.');
    const n=dimension(value.ambientDimension);
    if(!Array.isArray(value.objects)||!Array.isArray(value.frame)) throw new Error('A whole experiment must include all source objects and the complete frame.');
    const columns=rows(value.frame,n,'Complete frame',true),basis=columns[0].map((_,c)=>columns.map(row=>row[c]));
    const frameData=normalize('frame','frame',{ambientDimension:n,position:value.position,basis});
    frame=add('frame','frame',frameData,'F');
    const nativeKinds=Object.fromEntries(Object.entries(nativeTypes).map(([kind,type])=>[type,kind]));
    nativeKinds.simplex='polytope'; nativeKinds['cartesian-frame']='frame';
    for(const object of value.objects) {
      const type=object?.data?.objectType,kind=nativeKinds[type];
      if(!kind||!object.id||ids.has(object.id)) throw new Error('Unknown source type or duplicate source ID in the experiment.');
      ids.set(object.id,type==='cartesian-frame'&&object.data.basis==='moving'?frame:kind+':legacy-'+(++serial));
    }
    const lieFor=data=>{
      if(data.dynkinSourceId) { const key=ids.get(data.dynkinSourceId); if(!key||!key.startsWith('lie:')) throw new Error('Missing Lie source in the experiment.'); return key; }
      const raw=String(data.dynkinType||''),family=['E','F','G'].includes(raw)?raw+(data.dynkinRank??n):raw;
      if(!family) throw new Error('The source has no Lie type.');
      const d=normalizeObject('lie','simple',{family,rank:data.dynkinRank??n});
      const previous=records.find(a=>a.kind==='lie'&&JSON.stringify(a.data)===JSON.stringify(d));
      return previous?keyOf(previous):add('lie','simple',d,family+(family.length===1?d.rank:''));
    };
    for(const object of value.objects) {
      const d=clone(object.data),type=d.objectType,key=ids.get(object.id),kind=key.split(':')[0];
      if(d.ambientDimension!=null&&d.ambientDimension!==n) throw new Error('The experiment contains incompatible source dimensions.');
      let data={...d,ambientDimension:n},subtype=kind;
      if(kind==='polytope') subtype=type;
      if(kind==='lie') { const raw=String(d.dynkinType||''),family=['E','F','G'].includes(raw)?raw+(d.dynkinRank??n):raw; data={family,rank:d.dynkinRank??n};subtype='simple'; }
      if(kind==='frame') data=d.basis==='moving'?clone(frameData):{ambientDimension:n,position:Array(n).fill(0),basis:identity(n)};
      if(kind==='matrix') { data={rows:n,cols:n,entries:rows(d.matrixRows,n,'Matrix').map(row=>row.map(String)),dataType:'real'}; if(d.matrixPresetKind&&d.matrixPresetKind!=='manual') data.construction={lie:lieFor(d),basis:d.matrixPresetKind}; }
      if(kind==='character') data.lattice=ids.get(d.lattice);
      if(['roots','weyl'].includes(kind)||kind==='lattice'&&d.basisMode==='dynkin') data.lie=lieFor(d);
      if(kind==='lattice'&&d.basisMode==='matrix-object') {data.matrix=ids.get(d.matrixSourceId);if(!data.matrix)throw new Error('Missing matrix source in the experiment.');}
      if(kind==='voronoi') {data.lattice=ids.get(d.latticeSourceId);if(!data.lattice)throw new Error('Missing lattice source in the experiment.');data.point=add('point','point',{ambientDimension:n,position:d.latticePoint||d.center||Array(n).fill(0)},object.name+'_center');}
      if(['fan','cone'].includes(kind)&&d.characterLatticeSourceId) {
        data.characterLattice=ids.get(d.characterLatticeSourceId);
        if(!data.characterLattice) throw new Error('Missing character lattice in the experiment.');
      }
      if(kind==='fan') {
        if(d.constructionMode==='cone-list') {
          data.cones=(d.coneSourceIds||[]).map(id=>{const key=ids.get(id);if(!key)throw new Error('Missing fan cone in the experiment.');return key;});
          for(const c of d.cones||[]) {
            if(c.sourceId) {const key=ids.get(c.sourceId);if(!key)throw new Error('Missing fan cone in the experiment.');if(!data.cones.includes(key))data.cones.push(key);}
            else data.cones.push(add('cone','cone',{ambientDimension:n,generators:c.generators},c.label||'cone'));
          }
        }
      }
      if(key!==frame) add(kind,subtype,data,object.name,key.slice(key.indexOf(':')+1));
      if(kind!=='lie'&&!nodes.includes(key)) nodes.push(key);
      const viewData={};for(const field of ['showDistricts','tropicalDistrictLabelDensity','showChambers','weylLabelMode','weylElementDisplayMode','weylLabelDensity','showLatticePoints','latticeBoundShape','latticeBoundRadius']) if(Object.hasOwn(d,field)) viewData[field]=d[field];
      layers.push([key,{style:clone(object.style||{}),labels:!!object.labels,visibleProjection:object.visibleProjection!==false,visibleSlice:!!object.visibleSlice,data:viewData}]);
    }
    return {records,frame,nodes,layers,viewport:clone(value.viewport||{}),legacy:true};
  }
  const slot=(id,label,kind,extra={})=>({id,label,kind,...extra});
  const definitions=[
    ...kinds.map(kind=>({id:kind+'-input',label:labels[kind]+' Input',input:kind,engine:'slice',slicing:true})),
    {id:'toric-variety-input',label:'Toric Variety Input',input:'variety',subtype:'toric',engine:'slice',slicing:true},
    {id:'slicing-scene',label:'Projection / 2D Slice',engine:'slice',slicing:true,slicingScene:true,canvas:true,light:true,slots:[slot('frame','Frame','frame')],fromKinds:[...kinds,'matrix','variety']},
    {id:'frame-details',label:'Frame / Slice Details',engine:'slice',slicing:true,light:true,marker:'frame-matrix',slots:[slot('frame','Frame','frame')]},
    {id:'cone-faces',label:'Cone Faces / Orbits',engine:'slice',slicing:true,light:true,marker:'toric-cone-face-list',slots:[slot('cone','Rational cone','cone')]},
    {id:'cone-variety',label:'Affine Toric Variety',engine:'slice',slicing:true,light:true,marker:'toric-cone-variety-info',slots:[slot('cone','Rational cone','cone')]},
    {id:'fan-orbits',label:'Fan / Orbits',engine:'slice',slicing:true,light:true,marker:'toric-fan-info',slots:[slot('fan','Fan','fan')]},
    {id:'fan-divisors',label:'Toric Divisors / Bundles',engine:'slice',slicing:true,light:true,marker:'toric-fan-divisor-info',slots:[slot('variety','Toric variety','variety',{subtype:'toric'})]},
    {id:'lattice-character',label:'Lattice / Equivariant Bundles',engine:'slice',slicing:true,light:true,marker:'slice-weight-info-out',slots:[slot('lattice','Lattice','lattice'),slot('point','Point / weight','point'),slot('variety','Toric variety','variety',{subtype:'toric',optional:true})]},
    {id:'slicing-display',label:'Slice Viewport / Layers',engine:'slice',slicing:true,display:true,viewTypes:['slicing-scene','geometry-view'],marker:'screen-zoom',slots:[],light:true},
    {id:'slicing-debug',label:'Slice Diagnostics',engine:'slice',slicing:true,display:true,viewTypes:['slicing-scene','geometry-view'],marker:'debug-warnings',slots:[],light:true}
  ];
  // The variant order is both the segment order and the default on first use.
  const helpers = {
    lattice: {name:'Lattice', field:'dynkinLatticeKind', variants:{weight:'Weights',root:'Roots'}},
    roots: {name:'Roots', field:'rootSignMode', variants:{all:'All',positive:'Positive',simple:'Simple'}},
    weyl: {name:'Chambers', variants:{default:''}}
  };
  function helperOptions(kind,lie,ambientDimension,variant=Object.keys(helpers[kind].variants)[0]) {
    const {field}=helpers[kind];
    const data=kind==='lattice'?root.MathWorkspaceDefaults.weightLattice(ambientDimension,lie).data:{lie,ambientDimension};
    if(field) data[field]=variant;
    return {data,defaultOnly:true};
  }
  const api={fanPolytope,parseCharacter,characterTerms,characterText,editPowers,helpers,helperOptions,kinds,labels,subtypes,nativeTypes,normalize,resize,number,dimension,identity,vector,rows,independent,isAsset,inputType,renderable,toricSide,fitsFrame,references,readRef,refKeys,derivedDimension,numberFieldLabel,isNumberField,numberFieldLatticeSource,numberFieldPolynomialQuery,searchNumberField,sUnitLabel,sUnitSource,sUnitStatus,placeSource,closure,issues,inputIssues,materialize,context,prepareImport,definitions,math,setKernel,clone,keyOf};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.MathWorkspaceSlicing=api;
}(typeof window!=='undefined'?window:globalThis));

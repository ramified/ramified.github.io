(function (root) {
  'use strict';
  const engine = root.RamificationLocalEngine || (typeof require === 'function' ? require('./place_ramification_engine.js') : null);
  const abs = n => n < 0n ? -n : n;
  const mod = (n,p) => (n%p+p)%p;
  const gcd = (a,b) => { a=abs(a); b=abs(b); while(b) [a,b]=[b,a%b]; return a; };
  const lcm = (a,b) => a/gcd(a,b)*b;
  const squareRoot = n => {
    if(n<2n) return n;
    let x=1n<<BigInt(Math.ceil(n.toString(2).length/2)), y=(x+n/x)/2n;
    while(y<x) { x=y; y=(x+n/x)/2n; }
    return x;
  };
  const fieldKey = a => a && a.kind+':'+a.id;
  const isNumberField = a => a?.kind==='field' && a.data.dataType==='number-field';
  const subscript = n => String(n).replace(/\d/g,d=>'₀₁₂₃₄₅₆₇₈₉'[d]);
  const searching = 'Searching S-units…';
  const embeddingNote = 'log embedding, orthonormal coordinates on Σ = 0';
  // One sentence per missing certificate, so the panel says why the lattice is not proven complete.
  const uncertified = result => [
    !result.unitCertified && (result.regulatorKnown
      ? 'Unit part not certified: the units found do not match the LMFDB regulator.'
      : 'Unit part not certified: regulator unknown (LMFDB unavailable).'),
    result.index !== '1' && (result.index === '∞'
      ? 'Finite part not certified: no S-unit found for some places yet.'
      : `Finite part not certified: valuations of the S-units found span a subgroup of index ${result.index} in ℤ^S.`)
  ].filter(Boolean).join(' ') || 'Not certified complete.';
  const types = [['finite','Finite'],['real','Real'],['complex','Complex']];
  const factorCache = new Map(), polynomialCache = new Map();
  function cached(cache,key,compute) {
    if(!cache.has(key)) {
      let value;
      try { value={result:compute()}; } catch(error) { value={error}; }
      if(cache.size>=128) cache.delete(cache.keys().next().value);
      cache.set(key,value);
    }
    const {result,error}=cache.get(key);
    if(error) throw error;
    return result;
  }
  function coefficients(data) {
    const {numberFieldSymbol:symbol,numberFieldPolynomial:source}=data;
    return cached(polynomialCache,JSON.stringify([symbol,source]),()=>{
      const polynomial=engine.rationalPolynomial(source,symbol);
      const result=polynomial.map(([value,denominator])=>denominator===1n?Number(value):NaN);
      if(result.length<3||result.length>9||result.at(-1)!==1||!result.every(Number.isSafeInteger)) {
        throw new Error('Use a monic integral defining polynomial of degree 2–8.');
      }
      if(result.length===3) {
        const [c,b]=polynomial.map(([value])=>value), d=b*b-4n*c;
        if(d>=0n&&squareRoot(d)**2n===d) throw new Error('The defining polynomial must be irreducible.');
      } else if(!engine.isIrreducibleOverQ(result)) throw new Error('The defining polynomial must be irreducible.');
      return result;
    });
  }
  function decomposition(poly,p) {
    return cached(factorCache,JSON.stringify([poly,p]),()=>engine.primeDecomposition(poly,p));
  }
  function normalize(source={}) {
    const placeType=source.placeType??'finite';
    if(!types.some(([type])=>type===placeType)) throw new Error('Choose a place type.');
    const base={field:String(source.field||''),placeType};
    if(placeType!=='finite') return {...base,embeddingIndex:source.embeddingIndex==null?null:Number(source.embeddingIndex)};
    const p=source.p==null||source.p===''?'':Number(source.p);
    const factor=Array.isArray(source.factor)?source.factor.map(String):String(source.factor||'');
    return {...base,p:Number.isSafeInteger(p)?p:'',factor,
      e:Number.isSafeInteger(source.e)&&source.e>0?source.e:null,
      f:Number.isSafeInteger(source.f)&&source.f>0?source.f:null};
  }
  function factorKey(factor,p,symbol) {
    const parsed=Array.isArray(factor)?factor.map(value=>[BigInt(value),1n]):engine.rationalPolynomial(factor,symbol);
    if(parsed.some(([,denominator])=>denominator!==1n)) return '';
    const values=parsed.map(([value])=>mod(value,BigInt(p)));
    while(values.at(-1)===0n) values.pop();
    return values.join(',');
  }
  function factorText(factor,p,symbol) {
    return factor.map((value,i)=>{
      const residue=Number(value), coefficient=residue>p/2?residue-p:residue;
      if(!coefficient) return '';
      const magnitude=Math.abs(coefficient);
      return (coefficient<0?' − ':' + ')+(i?(magnitude===1?'':magnitude)+symbol+(i>1?'^'+i:''):magnitude);
    }).reverse().join('').replace(/^ \+ |^ (?=−)/,'')||'0';
  }
  function resolve(source,ring,field) {
    const data=normalize(source);
    if(data.placeType==='finite') data.e=data.f=null;
    if(!isNumberField(ring)) return {data,issue:'Choose a number field.'};
    let factors=[];
    try {
      const poly=coefficients(ring.data);
      if(data.placeType!=='finite') {
        const r1=field?.r1??(poly.length===3?(BigInt(poly[1])**2n-4n*BigInt(poly[0])>0n?2:0):null);
        const count=data.placeType==='real'?r1:r1==null?null:(poly.length-1-r1)/2;
        const offset=data.placeType==='real'?0:r1;
        if(count==null) return {data,issue:'Computing embeddings…'};
        if(!Number.isSafeInteger(data.embeddingIndex)||data.embeddingIndex<offset||data.embeddingIndex>=offset+count) {
          return {data,count,offset,issue:'Choose an embedding of this type.'};
        }
        return {data,count,offset,issue:''};
      }
      factors=decomposition(poly,data.p);
      if(!data.factor || !data.factor.length) return {data,factors,issue:'Choose an irreducible factor.'};
      let key;
      try { key=factorKey(data.factor,data.p,ring.data.numberFieldSymbol); } catch(_) {}
      const selected=factors.find(factor=>factor.factor.join(',')===key);
      if(!selected) return {data,factors,issue:'Choose an irreducible factor of the defining polynomial mod p.'};
      return {data:{...data,factor:selected.factor,e:selected.e,f:selected.f},factors,selected,issue:''};
    } catch(error) { return {data,factors,issue:error.message}; }
  }
  // symbol: the Place asset's own name; finite places then read "𝔭₂ = (7, a + 3) ⊂ R".
  function label(data,ring,fieldName,resolved,symbol='𝔭') {
    const {issue,data:value}=resolved||resolve(data,ring);
    if(issue) return 'Place · '+issue;
    if(value.placeType!=='finite') return `∞${subscript(value.embeddingIndex+1)} (${value.placeType})`;
    return `${symbol} = (${value.p}, ${factorText(value.factor,value.p,ring.data.numberFieldSymbol)}) ⊂ ${fieldName||'K'}`;
  }

  function helmert(logs) {
    // On the sum-zero hyperplane the orthonormal covolume is sqrt(|S|)
    // times the S-regulator computed by deleting any one place coordinate.
    let sum=logs[0];
    return logs.slice(1).map((value,i)=>{
      const k=i+1, coordinate=(sum-k*value)/Math.sqrt(k*(k+1));
      sum+=value;
      return coordinate;
    });
  }
  function determinant(matrix) {
    const a=matrix.map(row=>row.slice()), n=a.length;
    let sign=1n, previous=1n;
    for(let k=0;k<n-1;k++) {
      const pivot=a.findIndex((row,i)=>i>=k&&row[k]!==0n);
      if(pivot<0) return 0n;
      if(pivot!==k) { [a[k],a[pivot]]=[a[pivot],a[k]]; sign=-sign; }
      for(let i=k+1;i<n;i++) for(let j=k+1;j<n;j++) {
        a[i][j]=(a[i][j]*a[k][k]-a[i][k]*a[k][j])/previous;
      }
      previous=a[k][k];
    }
    return n?sign*a[n-1][n-1]:1n;
  }
  function quadraticBasis(poly,fallback) {
    if(poly.length!==3) return fallback;
    const [c,b]=poly.map(BigInt), discriminant=b*b-4n*c;
    let rest=abs(discriminant), square=1n, squareFree=discriminant<0n?-1n:1n;
    for(let p=2n;p*p<=rest;p++) {
      if(p>10000n) {
        const root=squareRoot(rest);
        if(root*root!==rest) return fallback;
        square*=root; rest=1n;
        break;
      }
      let odd=false;
      while(rest%p===0n) { rest/=p; odd=!odd; if(!odd) square*=p; }
      if(odd) squareFree*=p;
    }
    squareFree*=rest;
    if(discriminant===0n||squareFree===1n) throw new Error('The defining polynomial must be irreducible.');
    const shift=mod(squareFree,4n)===1n?square:0n;
    return {integralBasis:['1',`(2*a+(${b+shift}))/${2n*square}`],powerBasis:false};
  }
  function fieldArithmetic(polynomial) {
    const f=polynomial.map(BigInt), n=f.length-1;
    const zero=()=>Array(n).fill(0n), one=zero(); one[0]=1n;
    function product(a,b) {
      const result=Array(2*n-1).fill(0n);
      a.forEach((value,i)=>b.forEach((other,j)=>{ result[i+j]+=value*other; }));
      for(let i=result.length-1;i>=n;i--) for(let j=0;j<n;j++) result[i-n+j]-=result[i]*f[j];
      return result.slice(0,n);
    }
    function matrix(a) {
      return one.map((_,j)=>{const column=zero();column[j]=1n;return product(a,column);});
    }
    function rational(num,den) {
      const divisor=num.reduce(gcd,abs(den))*(den<0n?-1n:1n);
      return {num:num.map(value=>value/divisor),den:den/divisor};
    }
    function parse(expression) {
      const text=String(expression).replace(/\\[()]/g,'').replace(/\\left|\\right/g,'')
        .replace(/\\(?:d?frac)\{(-?\d+)\}\{(\d+)\}/g,'($1/$2)').replace(/\^\{(\d+)\}/g,'^$1');
      const terms=Array.isArray(expression)?expression.map(value=>engine.rationalPolynomial(value)[0]):engine.rationalPolynomial(text);
      if(terms.length>n) throw new Error('An element is outside the power basis.');
      const den=terms.reduce((d,[,next])=>lcm(d,next),1n);
      return rational(one.map((_,i)=>terms[i]?terms[i][0]*(den/terms[i][1]):0n),den);
    }
    const multiply=(a,b)=>rational(product(a.num,b.num),a.den*b.den);
    const determinants=(columns,num)=>columns.map((_,i)=>determinant(columns.map((col,j)=>i===j?num:col)));
    function inverse({num,den}) {
      const columns=matrix(num), d=determinant(columns);
      if(!d) throw new Error('Cannot invert a zero divisor.');
      return rational(determinants(columns,one).map(value=>value*den),d);
    }
    function power(value,k) {
      let result={num:one,den:1n}, base=k<0n?inverse(value):value;
      for(let exponent=abs(k);exponent;exponent>>=1n) {
        if(exponent&1n) result=multiply(result,base);
        if(exponent>1n) base=multiply(base,base);
      }
      return result;
    }
    return {n,one,product,matrix,parse,rational,multiply,power,determinants};
  }
  function logVector(value,embeddings,places=[],valuations=[]) {
    const {num,den}=value;
    const scale=Math.max(...num.map(a=>abs(a).toString(2).length));
    const shift=BigInt(Math.max(0,scale-500)), denominatorShift=BigInt(Math.max(0,den.toString(2).length-500));
    const coefficients=num.map(a=>Number(abs(a)>>shift)*(a<0n?-1:1));
    const offset=Number(shift-denominatorShift)*Math.LN2-Math.log(Number(den>>denominatorShift));
    const evaluate=({re,im},weight)=>{
      let x=0,y=0;
      for(let i=coefficients.length-1;i>=0;i--) [x,y]=[re*x-im*y+coefficients[i],im*x+re*y];
      return weight*(Math.log(Math.hypot(x,y))+offset);
    };
    return [...embeddings.real.map(re=>evaluate({re,im:0},1)),...embeddings.complex.map(z=>evaluate(z,2)),
      ...places.map((place,i)=>-Number(valuations[i])*place.f*Math.log(place.p))];
  }
  const dot=(a,b)=>a.reduce((sum,value,i)=>sum+value*b[i],0);
  const squared=v=>dot(v,v);
  function orthogonalize(rows) {
    const orthogonal=[], squaredLengths=[], mu=[];
    for(const row of rows) {
      const coefficients=orthogonal.map((v,i)=>squaredLengths[i]>1e-18?dot(row.logs,v)/squaredLengths[i]:0);
      const perpendicular=row.logs.map((value,j)=>orthogonal.reduce((sum,v,i)=>sum-coefficients[i]*v[j],value));
      orthogonal.push(perpendicular); squaredLengths.push(squared(perpendicular)); mu.push(coefficients);
    }
    return {squaredLengths,mu};
  }
  function subtract(row,other,k,arithmetic) {
    if(!k) return row;
    if(abs(k)>10000n) throw new Error('Generator reduction exceeded its coefficient budget.');
    const value=arithmetic.multiply(row.value,arithmetic.power(other.value,-k));
    return {value,logs:row.logs.map((entry,i)=>entry-Number(k)*other.logs[i]),
      ...(row.valuations?{valuations:row.valuations.map((entry,i)=>entry-k*other.valuations[i])}:{})};
  }
  function reduceUnits(basis,candidate,arithmetic) {
    const rows=[...basis,candidate];
    if(squared(candidate.logs)<1e-18) return basis;
    for(let k=1,steps=0;k<rows.length;) {
      if(++steps>80) return basis;
      let {mu,squaredLengths}=orthogonalize(rows);
      for(let j=k-1;j>=0;j--) {
        rows[k]=subtract(rows[k],rows[j],BigInt(Math.round(mu[k][j])),arithmetic);
        ({mu,squaredLengths}=orthogonalize(rows));
      }
      if(squared(rows[k].logs)<1e-18) rows.splice(k,1);
      else if(squaredLengths[k]>=(0.75-mu[k][k-1]**2)*squaredLengths[k-1]) k++;
      else { [rows[k],rows[k-1]]=[rows[k-1],rows[k]]; k=Math.max(1,k-1); }
    }
    return rows;
  }
  function addValuations(basis,row,arithmetic) {
    for(let i=0;i<basis.length;i++) {
      while(row.valuations[i]&&basis[i]) {
        row=subtract(row,basis[i],row.valuations[i]/basis[i].valuations[i],arithmetic);
        if(row.valuations[i]) [basis[i],row]=[row,basis[i]];
      }
      if(row.valuations[i]) { basis[i]=row; return null; }
    }
    return row;
  }
  function localValuations(value,norm,groups,arithmetic) {
    let remaining=norm;
    const valuations=[];
    for(const {p,components,selected,projectors} of groups) {
      let exponent=0;
      while(remaining%p===0n) { remaining/=p; exponent++; }
      if(!exponent) {
        selected.forEach(({i})=>{valuations[i]=0n;});
        continue;
      }
      if(components.length===1) {
        const [{i,f}]=selected;
        if(exponent%f) return null;
        valuations[i]=BigInt(exponent/f);
        continue;
      }
      // Lift each CRT projector mod p^(ord_p(Norm)+1). The determinant of
      // xE+(1-E) gives the norm on that local factor, hence f times its valuation.
      const modulus=p**BigInt(exponent+1), normalize=a=>a.map(v=>mod(v,modulus));
      const multiply=(a,b)=>normalize(arithmetic.product(a,b));
      if(!projectors.has(exponent)) projectors.set(exponent,selected.map(({component})=>{
        let e=arithmetic.one.map((_,i)=>BigInt(component.projector[i]||0));
        for(let precision=1;precision<=exponent;precision*=2) {
          e=multiply(multiply(e,e),arithmetic.one.map((one,i)=>3n*one-2n*e[i]));
        }
        return e;
      }));
      let accounted=0;
      for(const [{i,f},e] of selected.map((place,j)=>[place,projectors.get(exponent)[j]])) {
        const numerator=multiply(value.num,e).map((v,j)=>mod(v+value.den*(arithmetic.one[j]-e[j]),modulus));
        let local=mod(determinant(arithmetic.matrix(numerator)),modulus), v=0;
        if(!local||value.den%p===0n) return null;
        while(local%p===0n) { local/=p; v++; }
        if(v%f) return null;
        accounted+=v; valuations[i]=BigInt(v/f);
      }
      if(accounted!==exponent) return null;
    }
    return remaining===1n?valuations:null;
  }
  function* shell(n,bound,head=[],onBoundary=false) {
    if(head.length===n) { if(onBoundary) yield head; return; }
    for(let i=head.some(Boolean)?-bound:0;i<=bound;i++) yield* shell(n,bound,[...head,i],onBoundary||Math.abs(i)===bound);
  }
  async function search({polynomial,field,places},{signal,maxCandidates=12000,maxMillis=1200}={}) {
    const arithmetic=fieldArithmetic(polynomial), {n,one}=arithmetic;
    const basisData=field.powerBasis?quadraticBasis(polynomial,field):field;
    const basis=basisData.integralBasis.map(arithmetic.parse);
    if(basis.length!==n) throw new Error('The field basis is incomplete.');
    const denominator=basis.reduce((d,value)=>lcm(d,value.den),1n);
    const columns=basis.map(value=>value.num.map(coefficient=>coefficient*(denominator/value.den)));
    const basisDet=determinant(columns);
    if(!basisDet) throw new Error('The field basis is singular.');
    const groups=[...new Set(places.map(place=>place.p))].map(prime=>{
      const components=decomposition(polynomial,prime);
      const selected=places.flatMap((place,i)=>place.p!==prime?[]:[{...place,i,component:components.find(c=>c.factor.join(',')===place.factor.join(','))}]);
      return {p:BigInt(prime),components,selected,projectors:new Map()};
    });
    const infinite=field.r1+field.r2, unitRank=infinite-1, rank=unitRank+places.length;
    let finite=Array(places.length).fill(null);
    const regulator=field.regulator;
    let units=[], unitCertified=unitRank===0;
    const valuationIndex=()=>finite.every(Boolean)?finite.reduce((index,row,i)=>index*abs(row.valuations[i]),1n):null;
    function acceptUnit(row) {
      if(unitCertified) return;
      try { units=reduceUnits(units,{value:row.value,logs:row.logs.slice(0,infinite)},arithmetic); }
      catch(error) { if(!error.message.includes('coefficient budget')) throw error; }
      // Deleting one log coordinate gives the usual regulator. The Euclidean
      // covolume in the sum-zero hyperplane is sqrt(infinite) times that value.
      if(units.length===unitRank&&regulator>0) {
        const covolume=Math.sqrt(orthogonalize(units).squaredLengths.reduce((a,b)=>a*b,1));
        unitCertified=Math.abs(covolume/(Math.sqrt(infinite)*regulator)-1)<=1e-6;
      }
    }
    function accept(value) {
      const divisor=value.den**BigInt(n), norm=abs(determinant(arithmetic.matrix(value.num)));
      if(!norm||norm%divisor) return;
      const absoluteNorm=norm/divisor;
      if(absoluteNorm===1n&&unitCertified) return;
      const valuations=localValuations(value,absoluteNorm,groups,arithmetic);
      if(!valuations) return;
      const logs=logVector(value,field.embeddings,places,valuations);
      if(!logs.every(Number.isFinite)||Math.abs(logs.reduce((a,b)=>a+b,0))>1e-6) return;
      const row={value,logs,valuations};
      if(absoluteNorm===1n) acceptUnit(row);
      else {
        // Keep the entire integer valuation span using Euclidean row operations.
        // A zero valuation remainder is an additional unit.
        const next=finite.slice();
        try {
          const kernel=addValuations(next,row,arithmetic);
          if(kernel) acceptUnit(kernel);
          finite=next;
        } catch(error) { if(!error.message.includes('coefficient budget')) throw error; }
      }
    }
    for(const expression of field.units||[]) {
      try {
        const value=arithmetic.parse(expression);
        const coordinates=arithmetic.determinants(columns,value.num);
        if(coordinates.every(c=>c*denominator%(basisDet*value.den)===0n)) accept(value);
      } catch(_) { /* Unknown unit encoding falls back to enumeration. */ }
    }
    const start=Date.now();
    let visited=0;
    enumerate: for(let bound=1;bound<=32;bound++) {
      for(const coordinates of shell(n,bound)) {
        if(unitCertified&&valuationIndex()===1n) break enumerate;
        if(visited++%48===0) {
          await new Promise(resolve=>setTimeout(resolve,0));
          if(signal?.aborted) return null;
          if(visited>maxCandidates||Date.now()-start>maxMillis) break enumerate;
        }
        const num=one.map((_,i)=>coordinates.reduce((sum,c,j)=>sum+BigInt(c)*columns[j][i],0n));
        accept(arithmetic.rational(num,denominator));
      }
    }
    const index=valuationIndex();
    // d is an index in the free valuation group. The S-unit image can itself
    // have index up to h_K, so d alone is not a lower bound inside the S-units.
    const h=Number.isSafeInteger(field.classNumber)&&field.classNumber>0?BigInt(field.classNumber):null;
    const lowerBound=index==null || units.length<unitRank?'∞':h?(index+h-1n)/h:1n;
    const entries=[...units.map(row=>({...row,valuations:places.map(()=>0n)})),...finite.filter(Boolean)];
    const logs=entries.map(row=>logVector(row.value,field.embeddings,places,row.valuations));
    const basisRows=logs.map(helmert);
    const certified=unitCertified&&index===1n&&basisRows.length===rank&&
      orthogonalize(basisRows.map(logs=>({logs}))).squaredLengths.every(length=>length>1e-18);
    const generators=entries.map(({value,valuations})=>({
      coordinates:arithmetic.determinants(columns,value.num).map(c=>{
        const numerator=c*denominator, den=basisDet*value.den, divisor=gcd(numerator,den)*(den<0n?-1n:1n);
        return den/divisor===1n?String(numerator/divisor):`${numerator/divisor}/${den/divisor}`;
      }),
      valuations:valuations.map(String)
    }));
    return {rank,certified,unitCertified,regulatorKnown:regulator>0,index:index?.toString()??'∞',lowerBound:String(lowerBound),basisRows,generators,integralBasis:basisData.integralBasis,
      powerBasis:!!basisData.powerBasis};
  }
  const api={types,isNumberField,coefficients,normalize,resolve,label,factorText,subscript,helmert,logVector,search,searching,embeddingNote,uncertified,fieldKey};
  if(typeof module!=='undefined'&&module.exports) module.exports=api; else root.MathWorkspacePlaces=api;
})(typeof self!=='undefined'?self:globalThis);

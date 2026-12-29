'use strict';
const assert = require('node:assert/strict');
const {parse,analyze,character,signature} = require('./meromorphic_functions');
const started = performance.now(), gamma = 0.5772156649015329, gamma1 = -0.07281584548367672;
const log2pi = Math.log(2*Math.PI), factorial = n => n ? n*factorial(n-1) : 1;
const near = (x,y,label) => assert.ok(Math.abs(x-y)<1e-9*(1+Math.abs(y)),label+' got '+x+', expected '+y);

// Evaluate the actual printed TeX, including fractions, implicit products and
// exponents. No access to the implementation's symbolic coefficients or AST.
function evaluate(tex, values) {
  const symbols = Object.keys(values).sort((a,b) => b.length-a.length);
  let i = 0;
  const take = s => tex.startsWith(s,i) && !!(i+=s.length);
  function group(end) {
    let total = 0;
    do {
      const sign = take('-') ? -1 : 1;
      let product = 1, count = 0;
      while (i<tex.length && ![end,'+','-'].includes(tex[i])) {
        if (take(' ')) continue;
        let value;
        if (take('\\frac{')) {
          value = group('}');
          assert.ok(take('{'),tex);
          value /= group('}');
        } else {
          const symbol = symbols.find(s => take(s));
          if (symbol) value = values[symbol];
          else if (take('(')) value = group(')');
          else {
            const m = /^\d+/.exec(tex.slice(i));
            assert.ok(m,'Unbound expression '+tex.slice(i)+' in '+tex);
            value = Number(m[0]); i += m[0].length;
          }
        }
        if (take('^{')) value **= group('}');
        product *= value; count++;
      }
      assert.ok(count,tex);
      total += sign*product;
    } while (take('+') || tex[i]==='-');
    assert.ok(take(end),tex);
    return total;
  }
  const value = group('');
  assert.equal(i,tex.length);
  return value;
}

// Independent numeric Laurent series: absolute exponents, unnormalized
// coefficients, ordinary long division and differentiation term by term.
const series = (k,...c) => Object.fromEntries(c.map((v,i) => [k+i,v]));
const terms = a => Object.keys(a).map(Number).filter(i => Math.abs(a[i])>1e-12).sort((a,b) => a-b);
const order = a => terms(a)[0];
function multiply(a,b) {
  const c = {};
  for (const i of terms(a)) for (const j of terms(b)) c[i+j] = (c[i+j]||0)+a[i]*b[j];
  return c;
}
function divide(a,b) {
  const r = {...a}, c = {}, start = order(b);
  for (let k=order(a)-start; k<=8; k++) {
    c[k] = (r[start+k]||0)/b[start];
    for (const j of terms(b)) r[j+k] = (r[j+k]||0) - c[k]*b[j];
  }
  return c;
}
const derivative = a => Object.fromEntries(terms(a).map(i => [i-1,i*a[i]]));
const logD = a => divide(derivative(a),a);
const neg = a => multiply(series(0,-1),a);
const one = series(0,1), rhoKeys = ['rho1','rho2','rho3'];

// Supply numerical values for the free symbols, including arbitrary Taylor
// coefficients. These are formal substitutions, not approximations to zeros.
function fixture(key,env,trial,r=1+trial) {
  const i = rhoKeys.indexOf(key)+1, s = i ? 1.37+0.41*i+trial/5 : Number(key);
  const m = i+trial, x = 1.9+trial, l = Math.log(x), c = .61+trial/3, d = -.74, e = .32;
  const values = {x,r,'\\ln x':l,'\\gamma':gamma,'\\gamma_1':gamma1,'\\ln(2\\pi)':log2pi,
    c_E:c,'c_{E,1}':d,'c_{E,2}':e,'\\kappa_K':.85,'\\gamma_K':-.21,h_K:2,R_K:.69,w_K:4};
  const S = series(0,s,1), T = series(0,s-1,1);
  const X = series(0,...Array.from({length:7},(_,k) => x**s*l**k/factorial(k)));
  const D = {s,m,r,x,l,c,d,S,T,X,values};
  if (i) {
    const rho = '\\rho_'+i;
    values[rho] = s; values['m_'+i] = m; values['a_'+i] = 1.82+trial;
    values['\\Gamma('+rho+')'] = .83;
    const F = series(m,values['a_'+i],-.61,.27);
    return {...D,Z:F,C:F,E:F,K:F,G:series(0,.83)};
  }
  function taylor(name,args,k,b) {
    const data = [b,.37+trial*.21,-.19,.25,-.17];
    data.forEach((v,j) => {
      const h = k+j, primes = h<3 ? "'".repeat(h) : '^{('+h+')}';
      values[name+primes+'('+args+')'] = v*factorial(h);
    });
    return series(k,...data);
  }
  const Z = s===1 ? series(-1,1,gamma,-gamma1,-.0048) : s===0 ?
    series(0,-.5,-log2pi/2,(values["\\zeta''(0)"]=-2.006)/2) :
    taylor('\\zeta',s,Number(s%2===0),s===-1 ? -1/12 : s===-3 ? 1/120 : .91+trial);
  const E = s===1 ? series(r,1,c,(d+c*c)/2,e/3+c*d/2+c**3/6) : taylor('L','E,'+s,1,.43+trial);
  const C = taylor('L',s+',\\chi',Number(s<=0 && env.χ.even===(s%2===0)),.85+trial);
  const {r1,r2} = env.K;
  const K = s===1 ? series(-1,.85,-.21*.85) :
    taylor('\\zeta_K',s,s%2 ? r2 : r1+r2-Number(s===0),s===0 ? -2*.69/4 : -.42-trial);
  let G = series(0,1,-gamma);
  if (s<=0) {
    let harmonic = 0;
    for (let j=1; j<=-s; j++) harmonic += 1/j;
    const residue = (-1)**s/factorial(-s);
    G = series(-1,residue,residue*(harmonic-gamma));
  }
  return {...D,Z,E,C,K,G};
}

const env = {E:{tex:'E'},χ:{tex:'\\chi',...character(4,3)},K:{tex:'K',r1:0,r2:1}};
const run = (text,e=env) => analyze(parse(text).tree,e);
const at = (a,key) => a.points.find(p => p.key===String(key));
const residue = (a,key) => at(a,key).residue.tex;
let checks = 0, expansions = 0, maxMs = 0;
function verify(text,keys,compute,options={}) {
  const e = {...env,...options.env}, start = performance.now(), a = run(text,e);
  maxMs = Math.max(maxMs,performance.now()-start);
  assert.deepEqual(a.points.map(p=>p.key).sort(),keys.map(String).sort(),text);
  assert.equal(a.zerosComplete,!options.incomplete,text);
  for (const p of a.points) {
    expansions++;
    const label = text+' at '+p.key;
    assert.doesNotMatch(p.expansion.tex,/\+-|\^\{1\}|1\\cdot|\\gamma[a-zA-Z]/,label);
    assert.doesNotMatch(p.expansion.text,/\\|frac|[{}]/,label);
    const match = /^(.*)\+O\((.*)\)$/.exec(p.expansion.tex);
    assert.ok(match,label);
    for (let trial=0; trial<3; trial++) {
      const f = fixture(p.key,e,trial), expected = compute(f), k = order(expected);
      near(evaluate(p.order.tex,f.values),k,label+' order');
      if (k) assert.equal(p.kind,k>0 ? 'zero' : 'pole',label);
      const rho = rhoKeys.includes(p.key), cutoff = rho ? k+1 : k<0 ? 1 : k+2;
      if (k<0 && !(rho && text==='1/ζ')) near(evaluate(p.residue.tex,f.values),expected[-1]||0,label+' residue');
      else assert.equal(p.residue,null,label);
      for (const t of [-.31,.17,.42,.68]) {
        const values = {...f.values,s:f.s+t};
        const target = terms(expected).filter(j => j<cutoff).reduce((sum,j) => sum+expected[j]*t**j,0);
        near(evaluate(match[1],values),target,label+' '+match[1]);
        near(evaluate(match[2],values),t**cutoff,label+' remainder');
        checks++;
      }
    }
  }
  return a;
}

// A5 rows 1–4. Check the complete principal parts and regular terms.
const zKeys = [1,-2,-4,...rhoKeys], eKeys = [1,0,-1,-2,-3,-4,...rhoKeys], incomplete = {incomplete:true};
const zeta = verify('ζ(s)',zKeys,f=>f.Z);
for (const n of [-6,-8,-200]) {
  const p = zeta.at(n);
  assert.equal(p.kind,'zero');
  assert.equal(p.order.text,'1');
  assert.equal(zeta.at(n),p);
}
assert.equal(zeta.at(-2),at(zeta,-2));
for (const n of [-7,2,3]) assert.equal(zeta.at(n),null);
assert.equal(run('Γ(s)').at(-7).kind,'pole');
assert.equal(run('L(E,s)').at(-6).kind,'zero');
assert.equal(run('1/(s-7)').at(-6),null);
assert.equal(run('ζ(s) Γ(s)').at(-6),null);
assert.deepEqual(zeta.points.map(p=>p.key).sort(),zKeys.map(String).sort());
assert.equal(at(zeta,1).expansion.tex,'\\frac{1}{s-1}+\\gamma+O(s-1)');
assert.equal(at(zeta,'rho1').order.text,'m₁');
const zlog = verify('−ζ′(s)/ζ(s)',zKeys,f=>neg(logD(f.Z)),incomplete);
assert.equal(at(zlog,1).expansion.tex,'\\frac{1}{s-1}-\\gamma+O(s-1)');
assert.equal(at(zlog,'rho1').expansion.tex,'-\\frac{m_1}{s-\\rho_1}+O(1)');
const zx = verify('−ζ′/ζ·x^s/s',[0,...zKeys],f=>divide(multiply(neg(logD(f.Z)),f.X),f.S),incomplete);
assert.equal(residue(zx,0),'-\\ln(2\\pi)');
assert.equal(residue(zx,'rho1'),'-\\frac{m_1x^{\\rho_1}}{\\rho_1}');
assert.equal(residue(zx,-4),'\\frac{x^{-4}}{4}');
const zxx = verify('−ζ′/ζ·x^s/(s(s−1))',[0,...zKeys],f=>divide(multiply(neg(logD(f.Z)),f.X),multiply(f.S,f.T)),incomplete);
assert.equal(residue(zxx,1),'x(\\ln x-1-\\gamma)');
assert.equal(residue(zxx,-2),'-\\frac{x^{-2}}{6}');
assert.equal(residue(zxx,'rho1'),'-\\frac{m_1x^{\\rho_1}}{\\rho_1(\\rho_1-1)}');

// A5 rows 5–7. The coefficient of the highest pole can vanish.
const elog = verify('−L′(E,s)/L(E,s)',eKeys,f=>neg(logD(f.E)),incomplete);
assert.equal(at(elog,1).condition.tex,'r\\ne 0');
assert.equal(at(elog,1).expansion.tex,'-\\frac{r}{s-1}-c_E+O(s-1)');
const exx = verify('L′(E,s)/L(E,s)·x^s/(s−1)²',eKeys,f=>divide(multiply(logD(f.E),f.X),multiply(f.T,f.T)),incomplete);
assert.equal(at(exx,1).condition.tex,'r\\ne 0');
assert.equal(residue(exx,1),'x(\\frac{r(\\ln x)^{2}}{2}+c_E\\ln x+c_{E,1})');
assert.deepEqual(at(exx,1).where.map(d=>d.tex),["\\frac{L'(E,s)}{L(E,s)}=\\frac{r}{s-1}+c_E+c_{E,1}(s-1)+c_{E,2}(s-1)^{2}+\\cdots"]);
const ex = verify('L′(E,s)/L(E,s)·x^s/s',eKeys,f=>divide(multiply(logD(f.E),f.X),f.S),incomplete);
assert.equal(residue(ex,0),"\\ln x+\\frac{L''(E,0)}{2L'(E,0)}");
const rankZero = fixture('1',env,0,0);
const regular = logD(rankZero.E), weighted = multiply(regular,rankZero.X);
for (const [result,expected] of [[elog,neg(regular)],[ex,divide(weighted,rankZero.S)],[exx,divide(weighted,multiply(rankZero.T,rankZero.T))]]) {
  const p = at(result,1);
  assert.equal(p.condition.tex,'r\\ne 0');
  assert.equal(order(expected),result===exx ? -2 : 0);
  near(evaluate(p.residue.tex,rankZero.values),expected[-1]||0,'rank zero residue');
  for (const t of [-.24,.39]) {
    const target = terms(expected).filter(k=>k<=0).reduce((a,k)=>a+expected[k]*t**k,0);
    near(evaluate(p.expansion.tex.split('+O(')[0],{...rankZero.values,s:1+t}),target,'rank zero expansion');
    checks++;
  }
}

// Gamma, primitive characters and number fields.
const g = verify('Γ(s)',[0,-1,-2,-3,-4],f=>f.G);
assert.equal(at(g,-1).expansion.tex,'-\\frac{1}{s+1}+\\gamma-1+O(s+1)');
const zg = verify('ζ(s)·Γ(s)',[1,0,-1,-3,...rhoKeys],f=>multiply(f.Z,f.G));
assert.equal(residue(zg,-1),'-\\zeta(-1)');
for (const [q,n,even,real] of [[4,3,false,true],[12,11,true,true],[5,2,false,false]]) {
  const χ = {tex:'\\chi',...character(q,n)};
  assert.equal(χ.even,even);
  const a = verify('L(s,χ)',[...even ? [0,-2,-4] : [-1,-3],...rhoKeys],f=>f.C,{env:{χ}});
  assert.equal(a.symmetric,real);
}
verify('ζ_K(s)',[1,-1,-2,-3,-4,...rhoKeys],f=>f.K);
verify('ζ_K(s)',[0,...zKeys],f=>f.K,{env:{K:{tex:'K',r1:2,r2:0}}});

// A5 rows 13–16. Check removability and reference substitution.
const iz = verify('1/ζ',zKeys,f=>divide(one,f.Z));
assert.equal(residue(iz,-2),"\\frac{1}{\\zeta'(-2)}");
assert.deepEqual(at(iz,'rho1').dependsOn.map(x=>x.tex),['m_1']);
const dz = verify('ζ′',[1,...rhoKeys],f=>derivative(f.Z),incomplete);
assert.equal(residue(dz,1),'0');
assert.deepEqual(run('ζ/ζ').points,[]);
for (const key of zKeys) {
  const {Z} = fixture(String(key),env,0);
  const ratio = divide(Z,Z);
  near(ratio[0],1,'ζ/ζ'); assert.deepEqual(terms(ratio),[0]);
}
verify('(s−1)ζ(s)',zKeys.slice(1),f=>multiply(f.T,f.Z));
const ref = {tex:'f',tree:parse('L(E,s)').tree,environment:env};
assert.deepEqual(verify('−f′/f',eKeys,f=>neg(logD(f.E)),{...incomplete,env:{f:ref}}),elog);

// A5 row 17. Count by modulus independently using φ(q) = sum_{d|q} prim(d).
for (const [q,n,order,even] of [[5,2,4,false],[7,3,6,false],[12,11,2,true],[16,3,4,false]]) {
  assert.deepEqual(character(q,n),{q,n,conductor:q,order,even,real:order===2,primitive:true,primitiveLabel:q+'.'+n});
}
assert.deepEqual(character(12,5),{q:12,n:5,conductor:3,order:2,even:false,real:true,primitive:false,primitiveLabel:'3.2'});
const counts = [0];
for (let q=1; q<=120; q++) {
  let units = 0, primitive = 0;
  for (let n=1; n<=q; n++) {
    let a=q,b=n;
    while (b) [a,b]=[b,a%b];
    if (a!==1) continue;
    units++;
    const c = character(q,n);
    if (c.primitive) primitive++;
    const induced = character(...c.primitiveLabel.split('.').map(Number));
    assert.ok(induced.primitive && induced.q===c.conductor && q%c.conductor===0);
    assert.equal(induced.even,c.even);
    assert.equal(induced.order,c.order);
  }
  const expected = counts.reduce((x,k,d) => d && q%d===0 ? x-k : x,units);
  assert.equal(primitive,expected,'primitive count at modulus '+q);
  counts.push(expected);
}
assert.equal(counts.reduce((a,b)=>a+b),2658);
assert.equal(character(1000,1).primitiveLabel,'1.1');
for (const args of [[1001,1],[0,1],[2,3],[8,2],[9,0],[1.5,1]]) assert.throws(()=>character(...args));
assert.throws(()=>run('L(s,χ)',{χ:character(12,5)}),/primitive/);
assert.deepEqual(run('L(s,χ)',{χ:character(1,1)}),zeta);

// Signatures use constant coefficient first, including large and negative inputs.
for (const [coeff,r1,r2] of [
  [[1,0,1],0,1],[[-2,0,1],2,0],[[0,-2,0,1],3,0],[[1,0,0,0,-1],2,1],
  [[1,0,0,0,0,0,0,0,1],0,4],[[4,0,-5,0,1],4,0],
  [[10n**40n-1n,-2n*10n**40n,10n**40n],2,0],[[10n**40n+1n,-2n*10n**40n,10n**40n],0,1]
]) assert.deepEqual(signature(coeff),{r1,r2});
assert.throws(()=>signature([1,-2,1]),/repeated/);
assert.throws(()=>signature([1,1]),/degree/);

const source = 'f₂’(s) f_2″ ζ_K(s) L(E₂,s) L(s,chi_2)';
const names = parse(source).names;
assert.deepEqual(names.map(t=>[t.kind,t.name,source.slice(t.start,t.end)]),[
  ['function','f₂','f₂'],['function','f₂','f_2'],['field','K','K'],['curve','E₂','E₂'],['dirichlet','χ₂','chi_2']
]);
assert.deepEqual(run("–zeta'(s)/zeta(s)"),zlog);
assert.deepEqual(run('Gamma(s)'),g);
assert.deepEqual(run('-f_2’(s)/f₂(s)',{'f₂':ref}),elog);
assert.deepEqual(run('f″',{f:ref}),run("L''(E,s)"));
assert.deepEqual(run('xˢ').points,[]);
assert.deepEqual(run('x^s/s'),run('xˢ s^-1'));
assert.deepEqual(run('L(s,chi)'),run('L(s,χ)'));
for (const f of ['ζ(s+1)','ζ(2s)','Γ(2s)','f(s-1)','L(E,s+1)','L(2s,χ)'])
  assert.throws(()=>parse(f),/Only the variable s is supported here\./);
for (const f of ['ζ+1','s-Γ(s)','L(E,s)+L(s,χ)'])
  assert.throws(()=>parse(f),/Sums are available only for rational functions\./);
for (const f of ['x^s/s(s−1)','1/2s','ζ/s Γ']) assert.throws(()=>parse(f),/parentheses/);
for (const f of ['1/ζ′','1/ζ′(s)','(Γ′)^-1']) assert.throws(()=>run(f),
  {message:'The poles are not determined, because the zeros of '+(f.includes('Γ')?'Γ':'ζ')+'′(s) are not known.'});
assert.throws(()=>run('1/(ζ′/ζ)'),{message:'The poles are not determined because the denominator has unknown zeros.'});
assert.throws(()=>parse('  '),{message:'Enter a formula.'});
for(const f of ['L','L(','L(E','L(E,','L(s,','L(s,χ']) assert.throws(()=>parse(f),{message:'Write L(E,s) or L(s,χ).'});
const renamed = "zeta2′(s) L(E37,s) f₂ f_2";
assert.deepEqual(parse(renamed,['zeta','zeta2','E3','E37','f','f₂']).names.map(n=>[n.name,renamed.slice(n.start,n.end)]),
  [['zeta2','zeta2'],['E37','E37'],['f₂','f₂'],['f₂','f_2']]);
assert.deepEqual(analyze(parse('-zeta2′/zeta2',{zeta2:ref}),{zeta2:ref}),elog);
for (const f of ['s^2-2','1/(s^2+1)','(s^2+1)/s']) assert.throws(()=>run(f),/rational zeros/);
assert.throws(()=>run('1/(s-s)'),/zero/);
assert.throws(()=>run('f',{f:{tree:parse('f').tree}}),/Circular/);
assert.throws(()=>run('f+s',{f:ref}),/Sums/);
assert.deepEqual(run('f+s',{f:{tree:parse('s+1').tree}}),run('2s+1'));
assert.deepEqual(run('(s^2+1)/(s^2+1)').points,[]);
assert.deepEqual(run('((s-2)/(s+3))′'),run('5/(s+3)^2'));
assert.deepEqual(run('s^2-5s+6'),run('(s-2)(s-3)'));
assert.deepEqual(run('(3s-2)^2/(s+1)').points.map(p=>[p.key,p.order.tex]),[['2/3','2'],['-1','-1']]);
assert.equal(residue(run('1/(2s-1)'),'1/2'),'\\frac{1}{2}');
assert.equal(at(run('Γ(s)/(s+8)'),-8).order.tex,'-2');
assert.equal(at(run('ζ(s)/(2s-1)'),'1/2').kind,'pole');
assert.equal(at(run('L(s,χ)/(2s-1)'),'1/2').kind,'mixed');
assert.equal(at(run('L(E,s)/(s-1)^2'),1).order.tex,'r-2');
assert.equal(at(run('L(E,s)/(s-1)^2'),1).kind,'mixed');
for (const text of ['ζ′(s)/ζ_K(s)','ζ(s)·L(s,χ)','L(s,χ) L(s,χ₂)','ζ(s)·L(E,s)','ζ f','f′/ζ'])
  assert.throws(()=>run(text,{...env,f:ref,'χ₂':{tex:'\\chi_2',...character(5,2)}}),
    {message:'Use only one L-function in a formula.'},text);
assert.deepEqual(run('ζ(s)·L(s,χ)/L(s,χ)'),zeta);
assert.deepEqual(run('ζ f/L(E,s)',{...env,f:ref}),zeta);
assert.equal(at(run('ζ^2'),'rho1').order.tex,'2m_1');
verify('Γ·ζ',[1,0,-1,-3,...rhoKeys],f=>multiply(f.G,f.Z));
assert.deepEqual(zeta.lines,[{left:0,center:.5,right:1}]);
assert.deepEqual(elog.lines,[{left:.5,center:1,right:1.5}]);
assert.deepEqual(run('Γ(s)').lines,[]);
assert.throws(()=>run('(ζ/ζ)′'),/zero function/);
assert.deepEqual(run('(s Γ ζ/(ζ Γ))′'),run('1'));
assert.equal(at(run('ζ_K',{K:{tex:'K'}}),0).kind,'zero');
assert.equal(at(run('1/Γ'),0).expansion.tex,'s+\\gamma s^{2}+O(s^{3})');
const second = at(run('ζ″/ζ'),'rho1');
assert.equal(second.condition.tex,'m_1^{2}-m_1\\ne 0');
assert.equal(second.residue.tex,'2m_1b_1');
assert.deepEqual(second.where.map(d=>d.tex),["\\frac{\\zeta'(s)}{\\zeta(s)}=\\frac{m_1}{s-\\rho_1}+b_1+\\cdots"]);
assert.equal(at(run('(ζ′/ζ)^2'),'rho1').condition,null);
assert.equal(at(run('(L′(E,s)/L(E,s))^2'),1).condition.tex,'r\\ne 0');
assert.deepEqual(at(zeta,'rho1').where,[]);
assert.deepEqual(at(run('s ζ'),'rho1').where.map(d=>d.tex),['\\zeta(s)=a_1(s-\\rho_1)^{m_1}+\\cdots']);
const browser = {};
require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('./meromorphic_functions'),'utf8'),browser);
assert.equal(JSON.stringify(browser.MeromorphicFunctions.analyze(parse('ζ').tree)),JSON.stringify(zeta));
console.log(expansions+' expansions, '+checks+' numeric substitutions, 2658 primitive characters.');
console.log('Parser, rational functions, signatures and references passed. Slowest A5 analysis '+maxMs.toFixed(2)+' ms. Total '+(performance.now()-started).toFixed(0)+' ms.');

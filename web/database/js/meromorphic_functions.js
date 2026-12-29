(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else if (typeof define === 'function' && define.amd) define([],factory);
  else root.MeromorphicFunctions = factory();
})(globalThis, function () {
  'use strict';
  const fail = message => { throw new Error(message); };
  const abs = n => n < 0 ? -n : n, gcd = (a, b) => b ? gcd(b, a % b) : abs(a);
  const list = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const digits = '₀₁₂₃₄₅₆₇₈₉', sub = n => String(n).replace(/\d/g, d => digits[d]);
  const sums = 'Sums are available only for rational functions.';
  function parse(text, known=[]) {
    if (!text.trim()) fail('Enter a formula.');
    const names = [], tokens = [], variable = 'Only the variable s is supported here.';
    const keys = known instanceof Map ? known.keys() : known[Symbol.iterator] ? known : Object.keys(known);
    const choices = [...keys].filter(x => x.length>1).sort((a,b) => b.length-a.length)
      .map(x => x.replace(/[.*+?^$()|[\]{}\\]/g,'\\$&'));
    const token = /(?:zeta|Gamma|chi|\p{L})(?:_\d+|[₀-₉]+)?|\d+|[⁰¹²³⁴⁵⁶⁷⁸⁹]+|\S/gu;
    for (const m of text.matchAll(choices.length ? new RegExp('('+choices.join('|')+')(?!_\\d|[₀-₉])|'+token.source,'gu') : token)) {
      if (m[1]) { tokens.push({v:m[1], known:true, start:m.index, end:m.index+m[1].length}); continue; }
      const raw = m[0], v = raw.replace(/^zeta/, 'ζ').replace(/^Gamma/, 'Γ').replace(/^chi/, 'χ')
        .replace(/_(\d+)$/, (_, n) => sub(n)).replace(/[−–]/, '-').replace(/[’′″]/, p => p === '″' ? "''" : "'");
      if (/^[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(v)) tokens.push({v:'^'}, {v:v.replace(/./g, c => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))});
      else tokens.push({v, start:m.index, end:m.index + raw.length});
    }
    let i = 0;
    const peek = () => tokens[i]?.v || '', take = v => peek() === v && !!++i;
    const letter = () => tokens[i]?.known || /^\p{L}/u.test(peek()), atom = () => letter() || /^\d/.test(peek()) || peek() === '(';
    function named(kind) {
      if (!letter() || peek() === 's') 
        fail(!peek() ? 'The formula is incomplete.' : kind === 'function' ? 'Unexpected symbol in the formula.' : 'Enter a name here.');
      const {v:name, start, end} = tokens[i++];
      names.push({kind, name, start, end});
      return {op:kind, name};
    }
    function primeCount() {
      let n = 0;
      while (peek()[0] === "'") n += tokens[i++].v.length;
      return n;
    }
    function primes(a,n=primeCount()) {
      while (n--) a = {op:"'", a};
      return a;
    }
    function primary() {
      if (take('(')) { const a = sum(); if (!take(')')) fail('Add a closing parenthesis.'); return a; }
      if (/^\d/.test(peek())) return {op:'integer', value:tokens[i++].v};
      if (take('s')) return {op:'s'};
      if (peek() === 'x' && (tokens[i+1]?.v === 'ˢ' || tokens[i+1]?.v === '^' && tokens[i+2]?.v === 's')) {
        i += tokens[i+1].v === 'ˢ' ? 2 : 3; return {op:'x'};
      }
      if (take('L')) {
        const count = primeCount(), hint = 'Write L(E,s) or L(s,χ).';
        if (!take('(') || !peek()) fail(hint);
        let a;
        if (take('s')) { if (!take(',') || !peek()) fail(peek() ? variable : hint); a = named('dirichlet'); }
        else { if (!letter()) fail(variable); a = named('curve'); if (!take(',') || !take('s')) fail(peek() ? variable : hint); }
        if (!take(')')) fail(peek() ? variable : hint);
        return primes(a,count);
      }
      const a = primes(take('ζ') ? take('_') ? named('field') : {op:'ζ'} : take('Γ') ? {op:'Γ'} : named('function'));
      if (take('(') && !(take('s') && take(')'))) fail(variable);
      return a;
    }
    function factor() {
      if (take('-')) return {op:'neg', a:factor()};
      let a = primes(primary());
      while (take('^')) {
        const sign = take('-') ? -1 : 1;
        if (!/^\d/.test(peek()) || !Number.isSafeInteger(+peek())) fail('Use an integer exponent.');
        a = primes({op:'^', a, k:sign * Number(tokens[i++].v)});
      }
      return a;
    }
    function product() {
      let a = factor();
      while (atom() || ['*','·','/'].includes(peek())) {
        const divide = take('/'), grouped = peek() === '(';
        if (!divide && !atom()) i++;
        a = {op:divide ? '/' : '*', a, b:factor()};
        if (divide && !grouped && atom()) fail('Use parentheses to clarify the product after division.');
      }
      return a;
    }
    const transcendental = a => a && (a.a ? transcendental(a.a) || transcendental(a.b) : !['integer','s','function'].includes(a.op));
    function sum() {
      let a = product();
      while (['+','-'].includes(peek())) {
        a = {op:tokens[i++].v, a, b:product()};
        if (transcendental(a)) fail(sums);
      }
      return a;
    }
    const tree = sum();
    if (peek()) fail('Unexpected symbol in the formula.');
    return {tree, names};
  }

  // On each cyclic factor, lowering the conductor divides the label's
  // exponent by the size of the kernel. Combine the reduced labels by CRT.
  function character(q, n) {
    if (!Number.isInteger(q) || q < 1 || q > 1000) fail('Use a modulus from 1 to 1000.');
    if (!Number.isInteger(n) || n < 1 || n > q || gcd(q,n) !== 1) fail('Use a coprime label between 1 and the modulus.');
    let conductor = 1, number = 1, order = 1, even = true, rest = q;
    for (let p = 2; p <= rest; p++) if (!(rest % p)) {
      let m = 1;
      while (!(rest % p)) { rest /= p; m *= p; }
      if (m === 2) continue;
      const two = p === 2, negative = two && n % 4 === 3;
      const size = two ? m / 4 : m - m / p, target = negative ? m - n % m : n % m;
      let g = two ? 5 : 2;
      if (!two) for (;; g++) {
        let x = 1, k = 0;
        do { x = x*g % (p*p); k++; } while (x % p !== 1 && x % p);
        if (k === p-1 && x !== 1) break;
      }
      let j = 0;
      for (let x = 1; x !== target; x = x*g % m) j++;
      if (negative || (!two && j % 2)) even = !even;
      const d = size / gcd(j,size), local = negative && d === 1 ? 2 : d;
      order *= local / gcd(local,order);
      let f = j ? m : negative ? 4 : 1, a = negative ? f-1 : 1;
      while (j && j % p === 0) { j /= p; f /= p; }
      for (; j; j--) a = a*g % f;
      while ((number - a) % f) number += conductor;
      conductor *= f;
    }
    return {q, n, conductor, order, even, real:order <= 2, primitive:q === conductor, primitiveLabel:conductor + '.' + number};
  }

  // Integer polynomials in ascending degree. Positive rescaling preserves Sturm signs.
  const trim = a => { while (a.length && !a.at(-1)) a.pop(); return a; };
  const primitive = a => { const d = a.reduce(gcd, 0n); return a.map(x => x / d); };
  const deriv = a => a.slice(1).map((x,i) => x*BigInt(i+1));
  const plus = (a,b,sign=1n) => trim(list(Math.max(a.length,b.length), i => (a[i]||0n) + sign*(b[i]||0n)));
  function times(a,b) {
    if (!a.length || !b.length) return [];
    const c = Array(a.length+b.length-1).fill(0n);
    a.forEach((x,i) => b.forEach((y,j) => { c[i+j] += x*y; }));
    return c;
  }
  function remainder(a,b) {
    const v = b.at(-1);
    while (a.length >= b.length) {
      const u = a.at(-1) * (v < 0 ? -1n : 1n), shift = a.length - b.length;
      a = primitive(trim(a.map((x,i) => x*abs(v) - u*(b[i-shift]||0n))));
    }
    return a;
  }
  function signature(coefficients) {
    const a = coefficients.map(x => typeof x === 'number' && !Number.isSafeInteger(x) ? fail('Use exact integer coefficients.') : BigInt(x));
    if (a.length < 3 || a.length > 9 || !a.at(-1)) fail('Use a polynomial of degree 2 to 8.');
    const chain = [a, deriv(a)];
    while (chain.at(-1).length > 1) {
      const r = remainder(chain.at(-2),chain.at(-1));
      if (!r.length) fail('Use a polynomial without repeated roots.');
      chain.push(r.map(x => -x));
    }
    const changes = side => chain.map(p => (p.at(-1) < 0 ? -1 : 1)*side**(p.length-1)).filter((v,i,s) => i && s[i-1] !== v).length;
    const r1 = changes(-1) - changes(1);
    return {r1, r2:(a.length-1-r1)/2};
  }

  function power(a,k,multiply,unit) {
    for (; k; k = Math.floor(k/2)) {
      if (k % 2) unit = multiply(unit,a);
      if (k > 1) a = multiply(a,a);
    }
    return unit;
  }
  function rational(op, a, b, k) {
    const {num:p, den:q} = a, {num:r, den:s} = b || {};
    if (op === '^') return k < 0 ? rational('/', {num:[1n],den:[1n]}, rational(op,a,null,-k))
      : {num:power(p,k,times,[1n]), den:power(q,k,times,[1n])};
    if (op === 'neg') return {num:p.map(x => -x),den:q};
    if (op === "'") return {num:plus(times(deriv(p),q), times(p,deriv(q)),-1n), den:times(q,q)};
    if (op === '/') return {num:times(p,s), den:times(q,r)};
    return {num:op === '*' ? times(p,r) : plus(times(p,s),times(q,r),op === '-' ? -1n : 1n), den:times(q,s)};
  }
  function quotient(a,b) {
    const c = [];
    for (let i = a.length-b.length; i >= 0; i--) {
      c[i] = a[i+b.length-1] / b.at(-1);
      b.forEach((v,j) => { a[i+j] -= c[i]*v; });
    }
    return c;
  }
  const fraction = (n,d=1n) => { const g = gcd(n,d)*(d < 0 ? -1n : 1n); return {n:n/g,d:d/g}; };
  const keyOf = ({n,d}) => d === 1n ? String(n) : n+'/'+d;
  function split({num,den}) {
    if (!den.length) fail('Division by zero is undefined.');
    if (!num.length) fail('The zero function has no isolated zeros.');
    let a = num, b = den;
    while (b.length) [a,b] = [b,remainder(a,b)];
    const roots = [], scale = fraction(num.at(-1),den.at(-1));
    for (const [poly,sign] of [[num,1],[den,-1]]) {
      let p = quotient(poly.slice(),primitive(a));
      // For a fully split polynomial, all roots times its leading coefficient
      // are integers. To the left of the first root, p(x-y) has one sign.
      while (p.length > 1) {
        const c = abs(p.at(-1)), bound = p.reduce((m,x) => m+abs(x),1n);
        let lo = -bound, hi = bound;
        while (lo+1n < hi) {
          const x = (lo+hi)>>1n;
          let t = [], h = 1n;
          for (let j = p.length-1; j >= 0; j--, h *= c) t = plus(times(t,[x,-1n]),[p[j]*h]);
          if (t.every(v => v*t.at(-1) >= 0n)) lo = x; else hi = x;
        }
        const root = fraction(lo,c), divisor = [-root.n,root.d], next = quotient(p.slice(),divisor);
        if (plus(p,times(next,divisor),-1n).length) fail('Rational functions must have rational zeros and poles.');
        roots.push({...root,sign}); p = next;
      }
    }
    return {roots, scale};
  }

  // Sparse Laurent polynomials. Only a single term is ever inverted.
  const term = (n,d=1n,p={}) => n ? [{...fraction(BigInt(n),BigInt(d)),p}] : [];
  const one = term(1), symbol = name => term(1,1,{[name]:1});
  function add(...args) {
    const out = new Map();
    for (const a of args) for (const {n,d,p} of a) {
      const key = JSON.stringify(p,Object.keys(p).sort()), old = out.get(key);
      const v = old ? fraction(n*old.d+old.n*d,d*old.d) : {n,d};
      if (v.n) out.set(key,{...v,p}); else out.delete(key);
    }
    return [...out.values()];
  }
  function mul(a,b) {
    const terms = [];
    for (const x of a) for (const y of b) {
      const p = {...x.p};
      for (const [k,v] of Object.entries(y.p)) if (!(p[k] = (p[k]||0)+v)) delete p[k];
      terms.push({...fraction(x.n*y.n,x.d*y.d),p});
    }
    return terms.length > 1 ? add(terms) : terms;
  }
  const inverse = ([{n,d,p}]) => term(d,n,Object.fromEntries(Object.entries(p).map(([k,v]) => [k,-v])));
  const memo = f => { const a = []; return i => a[i] ??= f(i); };
  const factorial = memo(k => k ? BigInt(k)*factorial(k-1) : 1n);
  const integer = a => !a.length ? 0 : a.length === 1 && !Object.keys(a[0].p).length ? Number(a[0].n) : null;
  const series = (o, lead=one, w=i => i ? [] : one) => ({o,lead,w:memo(w)});
  const unit = series([]);
  function product(a,b) {
    return series(add(a.o,b.o),mul(a.lead,b.lead), k => add(...list(k+1,i => mul(a.w(i),b.w(k-i)))));
  }
  function reciprocal(a) {
    const w = memo(k => k ? mul(term(-1),add(...list(k,i => mul(w(i),a.w(k-i))))) : one);
    return series(mul(term(-1),a.o),inverse(a.lead),w);
  }
  function differentiate(a) {
    const coeff = k => mul(add(a.o,term(k)),a.w(k));
    let j = 0;
    while (!coeff(j).length) {
      if (++j > 64) fail('The first nonzero derivative could not be determined.');
    }
    return series(add(a.o,term(j-1)),a.lead,k => coeff(k+j));
  }
  // u'/u = c0 + c1 t + ...
  function fromLog(o,lead,c) {
    const w = memo(k => k ? mul(term(1,k),add(...list(k,i => mul(c(i),w(k-1-i))))) : one);
    return series(o,lead,w);
  }

  const frac = (a,b) => '\\frac{'+a+'}{'+b+'}', index = s => String(s).length === 1 ? '_'+s : '_{'+s+'}';
  const pow = (x,k) => String(k)==='1' ? x : x+'^{'+k+'}';
  const join = (a,b) => a+(/\\[a-zA-Z]+$/.test(a) && /^[a-zA-Z]/.test(b) ? ' ' : '')+b;
  function print(a,divisor='') {
    if (a.length>1) {
      const x = Object.keys(a[0].p).find(x => /^x(\^|$)/.test(x) && a.every(t => t.p[x]===1));
      if (x) return x+'('+print(mul(a,inverse(symbol(x))).sort((a,b) => Number(a.n<0n)-Number(b.n<0n)))+')';
    }
    return a.map(({n,d,p},i) => {
      let top = '', bottom = d === 1n ? '' : String(d);
      for (let [name,k] of Object.entries(p).sort(([a],[b]) => Number(a.startsWith('\\ln'))-Number(b.startsWith('\\ln')))) {
        if (abs(k)>1 && (name.includes('^') || name.startsWith('\\ln'))) name = '('+name+')';
        const f = pow(name,abs(k));
        if (k<0) bottom = join(bottom,f); else top = join(top,f);
      }
      if (divisor) bottom = join(bottom,bottom && divisor.startsWith('s') && divisor!=='s' ? '('+divisor+')' : divisor);
      if (abs(n)!==1n || !top) top = abs(n)+top;
      return (n<0 ? '-' : i ? '+' : '') + (bottom ? frac(top,bottom) : top);
    }).join('') || '0';
  }
  const numberTex = q => print(term(q.n,q.d));
  const shift = (s,q) => !q.n ? s : s+(q.n<0 ? '+' : '-')+numberTex({n:abs(q.n),d:q.d});
  const unicode = {rho:'ρ',zeta:'ζ',Gamma:'Γ',gamma:'γ',kappa:'κ',chi:'χ',pi:'π',ne:'≠',ln:'ln',cdot:'·',cdots:'⋯',quad:' '};
  function display(tex) {
    let text = tex.replace(/\\([a-zA-Z]+)/g, (_,x) => unicode[x] || x)
      .replace(/_\{(\d+)\}|_(\d)/g, (_,n,d) => sub(n || d)).replace(/'/g,'′');
    const group = s => /^[\p{L}₀-₉]+$|^\d+$/u.test(s) ? s : '('+s+')';
    while (text.includes('{')) {
      const next = text.replace(/frac\{([^{}]*)\}\{([^{}]*)\}/g,(_,a,b) => group(a)+'/'+group(b))
        .replace(/([_^])\{([^{}]*)\}/g,(_,op,s) => op+group(s));
      if (text === next) { text = text.replace(/[{}]/g,''); break; }
      text = next;
    }
    return {tex,text:text.replace(/-/g,'−').replace(/([\p{L}₀-₉0-9)])ln /gu,'$1 ln ').replace(/≠ /g,' ≠ ')};
  }
  function local(f,z) {
    const {op,tex,even,r1,r2,id} = f, {n,d,pos,rho,defs} = z;
    const s = pos.tex, integral = !rho && d===1n, v = integral ? Number(n) : null;
    const value = (x,j=0) => {
      const suffix = j<=2 ? "'".repeat(j) : '^{('+j+')}';
      if (op==='curve') return 'L'+suffix+'('+tex+','+x+')';
      if (op==='dirichlet') return 'L'+suffix+'('+x+','+tex+')';
      return id+suffix+'('+x+')';
    };
    if (op==='x') return series([],v===0 ? one : symbol(pow('x',s)),k => term(1,factorial(k),k ? {'\\ln x':k} : {}));
    if (op==='Γ' && integral) {
      const m = v>0 ? v-1 : -v, fact = factorial(m);
      return fromLog(term(v>0 ? 0 : -1),v>0 ? term(fact) : term((-1)**m,fact),memo(k =>
        add(k ? term((-1)**(k+1),1,{['\\zeta('+(k+1)+')']:1}) : term(-1,1,{'\\gamma':1}),
          ...list(m,i => term(v>0 ? (-1)**k : 1,BigInt(i+1)**BigInt(k+1))))));
    }
    if (op==='ζ' && v===1) return series(term(-1),one,k => k ? term((-1)**(k-1),factorial(k-1),
      {['\\gamma'+(k>1 ? index(k-1) : '')]:1}) : one);
    const curve = op==='curve', pole = op==='field' && v===1, center = curve && v===1;
    const atZero = op==='field' && v===0, label = index(id);
    let o = [], lead;
    if (rho && f.center) {
      o = symbol('m'+index(rho));
    } else if (pole) { o = term(-1); lead = symbol('\\kappa'+index(tex)); }
    else if (center) o = symbol('r');
    else if (!rho && f.center && op!=='ζ' && 2n*n > (curve ? d : 0n) && 2n*n < (curve ? 3n*d : 2n*d))
      o = symbol('m'+label+'('+s+')');
    else if (integral && v<=0) {
      if (op==='ζ' && !v) lead = term(-1,2);
      else if (op==='field') {
        const rank = i => Number.isInteger(i===1 ? r1 : r2) ? term(i===1 ? r1 : r2) : symbol('r_'+i+'('+tex+')');
        if (!r1 && !r2) z.positiveSum = ['r_1('+tex+')','r_2('+tex+')'];
        o = v%2 ? rank(2) : add(rank(1),rank(2),term(v ? 0 : -1));
        if (atZero) lead = term(-1,1,{['h'+index(tex)]:1,['R'+index(tex)]:1,['w'+index(tex)]:-1});
      } else if (curve || (op==='ζ' && !(v%2)) || (op==='dirichlet' && even===!(v%2))) o = one;
    }
    const order = integer(o);
    if (order!==null && !pole) {
      const coeff = k => term(1,factorial(k+order),{[value(s,k+order)]:1});
      lead ||= coeff(0);
      return series(o,lead,k => !k ? one : op==='ζ' && v===0 && k===1 ? symbol('\\ln(2\\pi)') : mul(coeff(k),inverse(lead)));
    }
    const suffix = k => rho ? index(rho+(k ? ','+k : '')) :
      index((pole ? tex : id)+(k ? ','+k : ''))+(pole || center ? '' : '('+s+')');
    const coefficient = k => pole && !k ? '\\gamma'+index(tex) : (rho ? 'b' : 'c')+suffix(k);
    function defined(name,k) {
      defs.set(name,{id:value('s'),k,formula:(t,base) => {
        if (k<0) return value('s')+'='+name+pow(base,print(o))+'+\\cdots';
        const principal = pole ? '-'+frac('1',t) : frac(print(o),t);
        return frac(value('s',1),value('s'))+'='+principal+'+'+
          list(k+1,i => coefficient(i)+(i ? pow(base,i) : '')).join('+')+'+\\cdots';
      }});
      return symbol(name);
    }
    return fromLog(o,lead || defined('a'+suffix(0),-1),memo(k => pole && !k ? symbol(coefficient(k)) : defined(coefficient(k),k)));
  }

  // m_i >= 1 at a zero, and r_1 + r_2 >= 1 for an unknown field signature.
  function bounds(o,positiveSum) {
    let c = 0;
    const weights = new Map();
    for (const {n,p} of o) {
      const names = Object.keys(p), name = names[0];
      if (names.length>1 || name && p[name]!==1) return [-Infinity,Infinity];
      if (name) weights.set(name,Number(n)); else c = Number(n);
    }
    const a = [...weights.values()];
    let min = a.some(x => x<0) ? -Infinity : c, max = a.some(x => x>0) ? Infinity : c;
    if (positiveSum) {
      const g = positiveSum.map(m => weights.get(m)||0);
      min += Math.min(...g); max += Math.max(...g);
    }
    return [min,max];
  }
  function describe(z,a) {
    const {o,lead,w} = a, k = integer(o);
    if (k===0) return null;
    const [lo,hi] = bounds(o,z.positiveSum), kind = lo>=0 ? 'zero' : hi<=0 ? 'pole' : 'mixed';
    const t = z.rho ? 's-'+z.pos.tex : shift('s',z), base = t==='s' ? t : '('+t+')';
    const powerOfT = j => pow(base,print(add(o,term(j))));
    let condition = null, residue = null, expansion = '', j = 0;
    const where = new Map(), depends = k===null && kind!=='zero' ? o.flatMap(x => Object.keys(x.p)) : [];
    if (lo===0 || hi===0) condition = display(print(o)+'\\ne 0');
    const first = w(0);
    if (first.length===1) {
      const unknown = Object.keys(first[0].p).filter(x => x!=='\\ln(2\\pi)' && bounds(symbol(x),z.positiveSum)[0]===0);
      if (unknown.length) condition = display(unknown.reduce(join,'')+'\\ne 0');
    } else {
      const [min,max] = bounds(first,z.positiveSum);
      if (min<=0 && max>=0) condition = display(print(first[0].n<0n ? mul(term(-1),first) : first)+'\\ne 0');
    }
    for (; j <= (k===null ? 0 : k<0 ? -k : 1); j++) {
      const c = mul(w(j),lead), exp = k===null ? null : k+j;
      const defs = c.flatMap(x => Object.keys(x.p)).filter(x => z.defs.has(x));
      if (j && exp>=0 && defs.some(x => !x.startsWith('c') || z.rho)) break;
      for (const x of defs) {
        const def = z.defs.get(x);
        if (z.bare && def.k<0) continue;
        if (!where.has(def.id)) where.set(def.id,[]);
        const row = where.get(def.id), slot = def.k<0 ? 0 : 1;
        if (!row[slot] || row[slot].k<def.k) row[slot] = def;
      }
      const value = print(c);
      if (exp===-1) residue = display(value);
      if (!c.length) continue;
      const sign = value.startsWith('-') && c.length===1 ? '-' : expansion ? '+' : '';
      let part = sign==='-' ? value.slice(1) : value;
      if (exp===0) { expansion += expansion && value[0]!=='-' ? '+'+value : value; continue; }
      if (exp<0) {
        const denom = exp===-1 ? t : pow(base,-exp);
        part = c.length>1 ? frac(part,denom) : print(c,denom).replace(/^-/,'');
      }
      else part = join(part==='1' ? '' : c.length>1 ? '('+part+')' : part,powerOfT(j));
      expansion += sign+part;
    }
    expansion += '+O('+(k!==null && k+j===0 ? '1' : k!==null && k+j===1 ? t : powerOfT(j))+')';
    return {key:z.key, x:z.x, position:z.pos, kind, order:display(print(o)), residue,
      ...(kind==='pole' ? {poleOrder:display(print(mul(term(-1),o)))} : {}),
      dependsOn:depends.map(display), condition, expansion:display(expansion),
      where:[...where.values()].map(row => display(row.flatMap(d => d.formula(t,base)).join(',\\quad ')))};
  }

  function analyze(tree, environment={}) {
    const points = [], locations = new Map(), bases = new Map(), active = new Set();
    // Keep a rational factor and a product of named functions. Combine powers
    // before taking derivatives, so identities reduce to rational constants.
    const factor = (id,at,f) => ({num:[1n],den:[1n],factors:new Map([[id,{at,f,k:1}]])});
    function finish(a) {
      const {scale,roots} = split(a), factors = [...(a.factors || [])];
      for (const [id,{f}] of factors) if (f) bases.set(id,f);
      for (const r of roots) locations.set(keyOf(r),r);
      const rationalAt = z => roots.reduce((u,r) => {
        const h = z.rho ? shift(z.pos.tex,r) : null;
        const diff = h ? symbol(r.n ? '('+h+')' : h) : term(z.n*r.d-r.n*z.d,z.d*r.d);
        const v = diff.length ? series([],diff,k => k===0 ? one : k===1 ? inverse(diff) : []) : series(one);
        return product(u,r.sign>0 ? v : reciprocal(v));
      },series([],term(scale.n,scale.d)));
      const bare = !roots.length && scale.n===scale.d && factors.length===1 && factors[0][1].k===1 && !!factors[0][1].f;
      return {bare,complete:factors.every(([,v]) => v.f),at:z => product(factors.reduce((u,[,{at,k}]) => {
        const x = at(z);
        return product(u,power(k<0 ? reciprocal(x) : x,abs(k),product,unit));
      },unit),rationalAt(z))};
    }
    function visit(node,env) {
      const {op,name,k} = node;
      if (op==='s' || op==='integer') return {num:op==='s' ? [0n,1n] : trim([BigInt(node.value)]),den:[1n]};
      const item = name && (env[name] || env[name.replace(/[₀-₉]+/g,s => '_'+[...s].map(c => digits.indexOf(c)).join(''))]);
      if (name && !item) fail('No '+op+' named '+name+'.');
      if (op==='function') {
        if (active.has(item)) fail('Circular function reference.');
        active.add(item);
        const a = visit(item.tree.tree || item.tree,item.environment || env);
        active.delete(item);
        return a;
      }
      if (!node.a) {
        if (op==='dirichlet' && item.primitive===false) fail('Use a primitive character.');
        if (op==='dirichlet' && item.q===1 || op==='field' && item.r1===1 && item.r2===0) return visit({op:'ζ'},env);
        const tex = item?.tex || (name || '').replace('χ','\\chi');
        const id = op==='field' ? '\\zeta'+index(tex) : op==='ζ' ? '\\zeta' : op==='Γ' ? '\\Gamma' : tex;
        const center = op==='curve' ? 1 : ['ζ','dirichlet','field'].includes(op) ? 0.5 : 0;
        const f = {...item,op,tex,id,center};
        return factor(op+id,z => local(f,z),f);
      }
      const a = visit(node.a,env), b = node.b && visit(node.b,env);
      if (op==="'" && a.factors?.size) {
        const u = finish(a);
        return factor(Symbol(),z => differentiate(u.at(z)));
      }
      if ((op==='+' || op==='-') && (a.factors?.size || b.factors?.size)) fail(sums);
      const q = rational(op,a,b,k);
      if (!q.den.length) fail('Division by zero is undefined.');
      q.factors = new Map();
      for (const [part,power] of [[a,op==='^' ? k : 1],[b,op==='/' ? -1 : 1]]) {
        for (const [id,v] of part?.factors || []) {
          if (power<0 && !v.f) {
            const den = node.b || node.a, base = den.a;
            const nameOf = n => env[n.name]?.plainName || n.name;
            const label = den.op==='function' ? nameOf(den) : den.op==="'" && (['ζ','Γ'].includes(base.op) ? base.op+'′(s)' :
              base.op==='curve' ? 'L′('+nameOf(base)+',s)' : base.op==='dirichlet' ? 'L′(s,'+nameOf(base)+')' :
              base.op==='field' ? 'ζ_'+nameOf(base)+'′(s)' : base.op==='function' && nameOf(base)+'′(s)');
            if (label) fail('The poles are not determined, because the zeros of '+label+' are not known.');
            fail('The poles are not determined because the denominator has unknown zeros.');
          }
          const degree = (q.factors.get(id)?.k || 0)+power*v.k;
          if (degree) q.factors.set(id,{...v,k:degree}); else q.factors.delete(id);
        }
      }
      return q;
    }
    const fn = finish(visit(tree.tree || tree,environment)), all = [...bases.values()], l = all.filter(f => f.center);
    if (l.length>1) fail('Use only one L-function in a formula.');
    const lines = l.map(({center}) => ({left:center-.5,center,right:center+.5}));
    function point(key,q,rho,x) {
      const pos = display(rho ? '\\rho'+index(rho) : numberTex(q));
      const z = {...q,key,pos,rho,x,bare:fn.bare,positiveSum:rho && ['m'+index(rho)],defs:new Map()};
      return [z,fn.at(z)];
    }
    const integers = new Map();
    function at(n) {
      if (!integers.has(n)) integers.set(n,describe(...point(String(n),fraction(BigInt(n)),0,n)));
      return integers.get(n);
    }
    if (all.some(f => f.op!=='x')) for (let i = 1; i>=-4; i--) locations.set(String(i),fraction(BigInt(i)));
    for (const [key,q] of locations) {
      const p = describe(...point(key,q,0,Number(q.n)/Number(q.d)));
      if (q.d===1n) integers.set(Number(q.n),p);
      if (p) points.push(p);
    }
    if (lines.length) for (let i = 1; i<=3; i++) {
      const p = describe(...point('rho'+i,{},i,lines[0].center));
      if (p) points.push(p);
    }
    const result = {points,zerosComplete:fn.complete,lines,symmetric:all.every(f => f.op!=='dirichlet' || f.real)};
    return Object.defineProperty(result,'at',{value:at});
  }
  return {parse,analyze,character,signature};
});

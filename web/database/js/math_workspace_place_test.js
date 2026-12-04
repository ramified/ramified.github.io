'use strict';
const assert=require('node:assert/strict');
const places=require('./math_workspace_places');
const slicing=require('./math_workspace_slicing');

const ring=(id,polynomial)=>({kind:'field',id,data:{dataType:'number-field',numberFieldSymbol:'a',numberFieldPolynomial:polynomial}});
const gaussian=ring('i','a^2+1'), sqrt2=ring('sqrt2','a^2-2'), sqrtMinus5=ring('sqrtMinus5','a^2+5');
const finite=(field,p,factor)=>places.resolve({field:slicing.keyOf(field),p,factor},field);
const realField={r1:2,r2:0,embeddings:{real:[-Math.SQRT2,Math.SQRT2],complex:[]},integralBasis:['1','a']};
const complexField=im=>({r1:0,r2:1,embeddings:{real:[],complex:[{re:0,im}]},integralBasis:['1','a']});
const determinant=([a,b])=>Math.abs(a[0]*b[1]-a[1]*b[0]);
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} ≈ ${expected}`);
const solve=(field,record,selected,options)=>places.search({polynomial:places.coefficients(field.data),field:record,places:selected},options);

async function run() {
  const first=finite(gaussian,5,'a+2'), second=finite(gaussian,5,'a-2');
  for(const {data,issue,factors} of [first,second]) {
    assert.equal(issue,'');
    assert.equal(factors.length,2);
    assert.deepEqual([data.e,data.f],[1,1]);
  }
  assert.deepEqual(first.data.factor,['2','1']);
  assert.deepEqual(second.data.factor,['3','1']);
  assert.deepEqual([finite(gaussian,3,'a^2+1').data.e,finite(gaussian,3,'a^2+1').data.f],[1,2]);
  assert.equal(finite(gaussian,2,'a+1').data.e,2);
  assert.match(finite(gaussian,5,'a+1').issue,/irreducible factor/);
  assert.match(finite(gaussian,9,'a+1').issue,/rational prime/);
  assert.equal(finite(ring('sqrt5','a^2-5'),2,'a+1').issue,'This prime divides the index of ℤ[a]; not supported yet.');
  assert.match(finite(ring('split','a^2-1'),5,'a+1').issue,/irreducible/);
  assert.match(finite(ring('split-cubic','a^3+a^2+2*a+2'),2,'a+1').issue,/irreducible/);
  assert.deepEqual(places.coefficients(ring('biquadratic','a^4-10*a^2+1').data),[1,0,-10,0,1]);
  assert.equal(places.resolve({placeType:'complex',embeddingIndex:0},gaussian).issue,'');
  assert.match(places.resolve({placeType:'real',embeddingIndex:0},gaussian).issue,/embedding of this type/);
  assert.match(places.resolve({placeType:'complex',embeddingIndex:1},gaussian).issue,/embedding of this type/);

  const prime7=finite(sqrt2,7,'a+3').data;
  const logarithms=places.logVector({num:[3n,1n],den:1n},realField.embeddings,[prime7],[1n]);
  close(logarithms.reduce((a,b)=>a+b),0);
  close(Math.hypot(...places.helmert(logarithms)),Math.hypot(...logarithms));
  const regulator=Math.log(1+Math.SQRT2);
  for(const units of [['\\( a + 1 \\)'],undefined]) {
    const result=await solve(sqrt2,{...realField,regulator,units},[prime7]);
    assert.equal(result.rank,2);
    assert.equal(result.certified,true);
    // The usual regulator deletes one place coordinate. Orthonormal
    // coordinates on the hyperplane in R^3 give area sqrt(3) R_K log N𝔭.
    close(determinant(result.basisRows),Math.sqrt(3)*regulator*Math.log(7));
    assert.deepEqual(result.generators.map(g=>g.valuations),[['0'],['1']]);
  }
  const unknown=await solve(sqrt2,realField,[prime7],{maxCandidates:180});
  assert.equal(unknown.certified,false);
  assert.equal(unknown.basisRows.length,2);
  assert.match(places.uncertified(unknown),/regulator unknown \(LMFDB unavailable\)/);
  const unsupportedRegulator=await solve(sqrt2,{...realField,regulator:regulator/2},[prime7],{maxCandidates:180});
  assert.equal(unsupportedRegulator.certified,false);
  assert.match(places.uncertified(unsupportedRegulator),/do not match the LMFDB regulator/);
  assert.match(places.uncertified({unitCertified:true,index:'2'}),/index 2 in ℤ\^S/);
  const gaussianResult=await solve(gaussian,complexField(1),[first.data,second.data]);
  assert.equal(gaussianResult.certified,true);
  close(determinant(gaussianResult.basisRows),Math.sqrt(3)*Math.log(5)**2);

  const prime2=finite(sqrtMinus5,2,'a+1').data;
  const inert=finite(sqrtMinus5,11,'a^2+5').data;
  const class2=await solve(sqrtMinus5,{...complexField(Math.sqrt(5)),classNumber:2},[prime2,inert],{maxCandidates:480});
  assert.equal(class2.rank,2);
  assert.equal(class2.index,'2');
  assert.equal(class2.lowerBound,'1');
  assert.equal(class2.certified,false);
  assert.deepEqual(class2.generators[0],{coordinates:['2','0'],valuations:['2','0']});
  assert.equal(class2.basisRows.length,2);
  const imaginaryLattice={kind:'lattice',id:'L',data:slicing.normalize('lattice','lattice',{basisMode:'s-units',numberField:'field:i'})};
  assert.equal(slicing.derivedDimension(imaginaryLattice,[gaussian]).n,0);
  assert.deepEqual(slicing.issues(imaginaryLattice,[gaussian,imaginaryLattice]),['S-unit rank 0 is outside 2–8.']);
  const controller=new AbortController();
  const aborted=solve(sqrt2,realField,[prime7],{signal:controller.signal});
  controller.abort();
  assert.equal(await aborted,null);
  console.log('Place and S-unit tests: splitting, index rejection, log coordinates, covolumes, local search, class number 2, rank limits, and cancellation passed');
}
run().catch(error=>{console.error(error);process.exitCode=1;});

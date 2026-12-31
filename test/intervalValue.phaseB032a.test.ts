import { describe, expect, it } from 'vitest';
import * as source from '../src/index';
// Import the checked-in browser module as well as the source. The unified
// build runs these same tests again after esbuild regenerates the bundle.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const bundlePath=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js');
const browser=await import(pathToFileURL(bundlePath).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(n:bigint|number,d:bigint|number=1)=>m.BigRational.from(BigInt(n),BigInt(d));
 const r=(n:bigint|number,d:bigint|number=1)=>m.makeRationalExpr(R(n,d));
 const ed=(s:number,d:number,p=R(2))=>m.makeEdStepExpr(BigInt(s),BigInt(d),p);
 const v=m.normalizeIntervalValue;
 const key=m.intervalValueKey;
 // A convergent of log2 3, by continued fraction to 80 digits: this many threes are almost exactly that many twos.
 const CLOSE=[137528045312n,217976794617n];
 describe('B.03.2a '+label,()=>{
  it('keeps AST identity separate from exact value, and reduces products of radicals',()=>{
   expect(m.equalIntervalExpr(ed(1,12),ed(2,24))).toBe(false);
   expect(m.equalIntervalValues(v(ed(1,12)),v(ed(2,24)))).toBe(true);
   expect(key(v(ed(1,12)))).toBe('2:1/12');
   expect(m.intervalValueToRational(v(m.makeMulExpr([ed(1,12),ed(11,12)]))).toFractionString()).toBe('2/1');
   expect(m.intervalValueToRational(v(ed(1,2,R(9,4)))).toFractionString()).toBe('3/2');
   expect(key(v(ed(1,2,R(1,4))))).toBe('2:-1/1');
   expect(()=>m.intervalValueToRational(v(ed(1,12)))).toThrow(/not rational/);
  });
  it('canonical prime exponents, inverse, rational powers and immutability',()=>{
   const comma=v(r(81,80)),fifth=v(r(3,2));
   expect(key(comma)).toBe('2:-4/1;3:4/1;5:-1/1');
   expect(key(m.composeIntervalValues(fifth,m.invertIntervalValue(fifth)))).toBe('');
   expect(key(m.powerIntervalValue(comma,R(0)))).toBe('');
   const half=m.powerIntervalValue(comma,R(1,2));
   expect(m.equalIntervalValues(m.composeIntervalValues(half,half),comma)).toBe(true);
   expect(m.equalIntervalValues(m.divideIntervalValues(comma,fifth),v(r(27,40)))).toBe(true);
   expect(key(v(m.makePowExpr(m.makeMulExpr([r(3,2),r(5,4)]),-2n)))).toBe('2:6/1;3:-2/1;5:-2/1');
   expect(Object.isFrozen(comma)).toBe(true);expect(Object.isFrozen(comma.terms)).toBe(true);
   expect(Object.isFrozen(comma.terms[0])).toBe(true);expect(Object.isFrozen(comma.terms[0]?.exponent)).toBe(true);
  });
  it('independent exact rational oracle across small fractions',()=>{
   const xs=Array.from({length:32},(_,i)=>({n:BigInt(i%7+1),d:BigInt(Math.floor(i/7)+1)}));
   for(const a of xs)for(const b of xs){
    const av=v(r(a.n,a.d)),bv=v(r(b.n,b.d));
    const cmp=a.n*b.d-b.n*a.d;
    expect(m.compareIntervalValues(av,bv)).toBe(cmp<0n?-1:cmp>0n?1:0);
    expect(m.intervalValueToRational(m.composeIntervalValues(av,bv)).eq(R(a.n*b.n,a.d*b.d))).toBe(true);
   }
  });
  it('independent ED integer cross-product ordering, negative coordinates, arbitrary period',()=>{
   for(let a=-12;a<=12;a++)for(let b=-12;b<=12;b++){
    expect(m.compareIntervalValues(v(ed(a,12)),v(ed(b,22)))).toBe(Math.sign(a*22-b*12));
   }
   expect(m.compareIntervalValues(v(ed(7,13,R(3))),v(r(3,2)))).toBe(1);
   expect(key(v(ed(13,13,R(3))))).toBe('3:1/1');
   // sqrt(3) vs cube-root(5): raise both to sixth power, 27 < 25 is false.
   expect(m.compareIntervalValues(v(ed(1,2,R(3))),v(ed(1,3,R(5))))).toBe(1);
  });
  it('independent numerical formula and no intermediate ratio overflow',()=>{
   for(const period of [2,3,5])for(let k=-30;k<=30;k++){
    const x=v(ed(k,22,R(period)));
    expect(Math.abs(m.evaluateIntervalValueCents(x)-1200*k/22*Math.log2(period))).toBeLessThan(1e-9);
    expect(Math.abs(m.evaluateIntervalValueRatio(x)/period**(k/22)-1)).toBeLessThan(1e-12);
   }
   const huge=v(m.makePowExpr(r(2),2000n));
   expect(m.evaluateIntervalValueCents(huge)).toBe(2400000);
   expect(()=>m.evaluateIntervalValueRatio(huge)).toThrow(/range/);
   expect(()=>m.evaluateIntervalValueRatio(m.invertIntervalValue(huge))).toThrow(/range/);
  });
  it('bounded AST, factoring, expansion, arithmetic and forged values reject explicitly',()=>{
   expect(()=>v(r(2n**4096n))).toThrow(/size limit/);
   expect(()=>v(r(1000000007n*1000000009n))).toThrow(/factorization work limit/);
   expect(()=>v(m.makeMulExpr(Array(2048).fill(r(2))))).toThrow(/node limit/);
   let nested:source.IntervalExpr=r(2);for(let i=0;i<65;i++)nested=m.makePowExpr(nested,1n);
   expect(()=>v(nested)).toThrow(/depth/);
   const cyclic={kind:'pow',exponent:1n} as unknown as source.PowIntervalExpr;
   (cyclic as {base:source.IntervalExpr}).base=cyclic;
   expect(()=>v(cyclic)).toThrow(/depth/);
   expect(()=>m.intervalValueToRational(v(m.makePowExpr(r(2),40000n)))).toThrow(/expanded integer size limit/);
   // Once refused for its size. Order is now certain here without expanding the powers. What is too close to call still rejects.
   expect(m.compareIntervalValues(v(m.makePowExpr(r(2),40000n)),v(r(3)))).toBe(1);
   expect(m.compareIntervalValues(v(r(3)),v(m.makePowExpr(r(2),40000n)))).toBe(-1);
   expect(()=>m.compareIntervalValues(v(m.makePowExpr(r(3),CLOSE[0]!)),v(m.makePowExpr(r(2),CLOSE[1]!)))).toThrow(/expanded integer size limit/);
   expect(()=>m.powerIntervalValue(v(r(2)),R(2n**256n))).toThrow(/size limit/);
   expect(()=>m.intervalValueKey({terms:[]})).toThrow(/normalized value/);
   expect(()=>v({kind:'rational',value:R(-1)})).toThrow(/positive/);
   expect(()=>v({kind:'rational',value:R(0)})).toThrow(/positive/);
  });
  it('exact equality and order never depend on evaluated proximity',()=>{
   const a=v(ed(1,12)),b=v(m.makeEdStepExpr(1000000000000000001n,12000000000000000000n,R(2)));
   expect(m.equalIntervalValues(a,b)).toBe(false);
   // Shared-prime cancellation reduces the comparison to one positive/negative power.
   expect(m.compareIntervalValues(a,b)).toBe(-1);
   // A close, but tractable, rational-power comparison uses exact integer products.
   expect(m.compareIntervalValues(v(ed(1,1200)),v(ed(1,1201)))).toBe(1);
  });
 });
}

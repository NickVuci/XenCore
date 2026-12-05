import {describe,expect,it} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(a:number|bigint,b:number|bigint=1)=>m.BigRational.from(BigInt(a),BigInt(b));
 const v=(a:number,b=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(a,b)));
 const ed=(k:number,N:number,P=2)=>m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(k),BigInt(N),R(P)));
 const key=m.intervalValueKey,eq=m.equalIntervalValues;
 const word=(p:source.MosPattern)=>p.degrees.map(d=>d.outgoing).join('');
 const gcd=(a:number,b:number):number=>b?gcd(b,a%b):a;
 describe('B.03.3c '+label,()=>{
  it('exhaustive binary cyclic words independently classified by window counts',()=>{
   for(let n=2;n<=9;n++)for(let mask=1;mask<(1<<n)-1;mask++){
    const w=Array.from({length:n},(_,i)=>mask&(1<<i)?'L':'s').join('');
    const a=w.split('L').length-1;
    const balanced=Array.from({length:n-1},(_,d)=>d+1).every(d=>{
     const counts=Array.from({length:n},(_,i)=>(w+w).slice(i,i+d).split('L').length-1);
     return Math.max(...counts)-Math.min(...counts)<=1;
    });
    if(!balanced){expect(()=>m.parseMosPattern(w)).toThrow(/balanced/);continue;}
    const p=m.parseMosPattern(w),generated=m.createMosPattern(a,n-a),rotations=Array.from({length:n},(_,i)=>word(m.rotateMosPattern(generated,i)));
    expect(rotations).toContain(w);expect(p.repetitions).toBe(gcd(a,n-a));expect(p.primitiveLength).toBe(n/p.repetitions);
   }
  });
  it('all 5–9 note families, rotations, rational hardness and arbitrary period',()=>{
   for(let n=5;n<=9;n++)for(let a=1;a<n;a++)for(let rot=0;rot<n;rot++){
    const p=m.rotateMosPattern(m.createMosPattern(a,n-a),rot);
    for(const [L,s] of [[4,3],[3,2],[2,1],[3,1],[1,1],[1,0]] as const)for(const P of [2,3]){
     const r=m.realizeMosWeights(p,'mos',v(P),R(L),R(s)),N=a*L+(n-a)*s;
     let k=0;for(let i=0;i<n;i++){expect(key(r.nominalDegrees[i]!.interval)).toBe(key(ed(k,N,P)));k+=p.degrees[i]!.outgoing==='L'?L:s;}
     expect(k).toBe(N);expect(eq(r.period,v(P))).toBe(true);expect(r.scale.degrees.flatMap(d=>d.provenance).length).toBe(n);
     const analysis=m.analyzeExactScale(r.scale);
     if(s===0){expect(r.form).toBe('collapsed');expect(r.scale.degrees.length).toBe(a);expect(analysis.isEqualStep).toBe(true);}
     else if(L===s){expect(r.form).toBe('equalized');expect(analysis.isEqualStep).toBe(true);expect(r.scale.degrees.length).toBe(n);}
     else{expect(r.form).toBe('distinct');expect(analysis.isMos).toBe(true);expect(analysis.isMyhill).toBe(p.repetitions===1);expect(analysis.isMultiMos).toBe(p.repetitions>1);}
    }
   }
  },30000);
  it('generator recovery compared with independent modular search in primitive period',()=>{
   for(let n=2;n<=10;n++)for(let a=1;a<n;a++)for(let rot=0;rot<n;rot++){
    const p=m.rotateMosPattern(m.createMosPattern(a,n-a),rot),r=m.realizeMosHardness(p,'mos',v(2),R(2));
    const w=p.degrees.slice(0,p.primitiveLength),N=(2*a+n-a)/p.repetitions;
    let k=0;const coords=w.map(d=>{const x=k;k+=d.outgoing==='L'?2:1;return x;});
    const expected=Array.from({length:N-1},(_,i)=>i+1).filter(g=>coords.some(x=>{
     const chain=Array.from({length:w.length},(_,i)=>(x+i*g)%N);
     if(new Set(chain).size!==w.length||!chain.every(z=>coords.includes(z)))return false;
     const distances=chain.slice(1).map((z,i)=>(coords.indexOf(z)-coords.indexOf(chain[i]!)+w.length)%w.length);
     return distances.every(d=>d===distances[0]);
    }));
    const recovered=r.generators.map(g=>g.nominal.largeSteps*2+g.nominal.smallSteps).sort((a,b)=>a-b);
    expect(recovered).toEqual(expected);
    for(const g of r.generators){const start=coords[w.findIndex(d=>d.id===g.nominal.startDegreeId)]!;expect(g.nominal.degreeIds.map(id=>coords[w.findIndex(d=>d.id===id)])).toEqual(Array.from({length:w.length},(_,i)=>(start+i*(g.nominal.largeSteps*2+g.nominal.smallSteps))%N));}
   }
  },30000);
  it('independent exact JI steps, symbolic non-octave period and closure',()=>{
   const p=m.createMosPattern(5,2),large=v(9,8),small=v(256,243),r=m.realizeMosSteps(p,'pyth',large,small);
   expect(eq(r.period,v(2))).toBe(true);
   expect(r.generators.some(g=>eq(g.interval,v(3,2)))).toBe(true);
   const symbolic=ed(7,12),x=m.realizeMosHardness(p,'symbolic',symbolic,R(7,3));
   expect(eq(x.period,symbolic)).toBe(true);expect(eq(x.large,m.powerIntervalValue(symbolic,R(7,41)))).toBe(true);
  });
  it('nominal identities retained across rotations, equalization and wrap collapse',()=>{
   const p=m.createMosPattern(5,2),q=m.rotateMosPattern(p,-1),r=m.realizeMosWeights(q,'collapse',v(2),R(1),R(0));
   expect(q.degrees.map(d=>d.id)).toEqual([...p.degrees.slice(-1),...p.degrees.slice(0,-1)].map(d=>d.id));
   expect(r.nominalDegrees.map(d=>d.id)).toEqual(q.degrees.map(d=>d.id));expect(r.scale.degrees.length).toBe(5);
   for(const d of r.nominalDegrees){const target=r.scale.degrees.find(x=>x.id===d.acousticDegreeId)!;expect(target.provenance.some(x=>x.id===d.id)).toBe(true);expect(eq(d.interval,m.composeIntervalValues(target.interval,m.powerIntervalValue(r.period,R(d.periodIndex))))).toBe(true);}
   const end=m.realizeMosWeights(p,'wrap',v(2),R(1),R(0));expect(end.nominalDegrees.some(d=>d.periodIndex===1n)).toBe(true);
   expect(Object.isFrozen(p)&&Object.isFrozen(p.degrees)&&Object.isFrozen(r.nominalDegrees)&&Object.isFrozen(r.generators[0]!.nominal.degreeIds)).toBe(true);
  });
  it('strict and multi period generator witnesses preserve primitive span',()=>{
   const p=m.createMosPattern(6,3),r=m.realizeMosHardness(p,'multi',v(3),R(2));
   expect(p.repetitions).toBe(3);expect(p.primitiveLength).toBe(3);expect(eq(r.primitivePeriod,m.powerIntervalValue(v(3),R(1,3)))).toBe(true);
   expect(eq(m.composeIntervalValues(r.generators[0]!.interval,r.generators[1]!.interval),r.primitivePeriod)).toBe(true);
  });
  it('invalid words, weights, exact steps, and resource bounds reject',()=>{
   for(const [a,b] of [[0,3],[3,0],[-1,2],[1.5,2],[256,1]])expect(()=>m.createMosPattern(a!,b!)).toThrow();
   for(const w of ['LLss','L S','sss',''])expect(()=>m.parseMosPattern(w)).toThrow();
   const p=m.createMosPattern(5,2);
   expect(()=>m.rotateMosPattern(p,1000001)).toThrow(/limit/);
   expect(()=>m.realizeMosHardness(p,'bad',v(2),R(1,2))).toThrow(/weight/);
   expect(()=>m.realizeMosWeights(p,'bad',v(2),R(1),R(-1))).toThrow(/weight/);
   expect(()=>m.realizeMosWeights(p,'bad',v(2),R(2n**128n),R(1))).toThrow(/oversized/);
   expect(()=>m.realizeMosSteps(p,'bad',v(9,8),v(5,4))).toThrow(/require/);
   expect(()=>m.realizeMosWeights(p,'bad',v(1),R(2),R(1))).toThrow(/period/);
   expect(()=>m.recoverMosGenerators({...p})).toThrow(/validated/);
  });
 });
}

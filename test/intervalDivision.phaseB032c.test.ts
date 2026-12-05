import { describe, expect, it } from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(n:bigint|number,d:bigint|number=1)=>m.BigRational.from(BigInt(n),BigInt(d));
 const v=(n:bigint|number,d:bigint|number=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(n,d)));
 const equal=m.equalIntervalValues, key=m.intervalValueKey;
 const spec=(family:source.IntervalDivisionFamily,span=v(2),divisions=7,direction:source.IntervalDivisionDirection='ascending')=>({family,span,divisions,direction});
 const rational=(x:source.ExactIntervalValue)=>m.intervalValueToRational(x);
 describe('B.03.2c '+label,()=>{
  it('canonical octave divisions, ascending and descending subharmonics',()=>{
   const ratios=(s:source.IntervalDivisionSpec)=>m.buildIntervalDivisionPoints(s).map(x=>rational(x.interval).toFractionString());
   expect(ratios(spec('OD'))).toEqual(['1/1','8/7','9/7','10/7','11/7','12/7','13/7','2/1']);
   expect(ratios(spec('UD'))).toEqual(['1/1','14/13','7/6','14/11','7/5','14/9','7/4','2/1']);
   expect(ratios(spec('UD',v(2),4,'descending'))).toEqual(['1/1','4/5','2/3','4/7','1/2']);
   expect(ratios(spec('OD',v(2),4,'descending'))).toEqual(['1/1','7/8','3/4','5/8','1/2']);
  });
  it('independent integer ratio oracle, exact spacing and monotonicity',()=>{
   for(const [a,b] of [[2,1],[3,1],[3,2],[7,5],[9,8]] as const)for(const direction of ['ascending','descending'] as const)for(const family of ['OD','UD'] as const)for(let N=1;N<=12;N++){
    const s=spec(family,v(a,b),N,direction),points=m.buildIntervalDivisionPoints(s);
    const A=BigInt(direction==='ascending'?a:b),B=BigInt(direction==='ascending'?b:a),n=BigInt(N);
    let delta:source.BigRational|undefined;
    for(let k=0;k<=N;k++){
     const i=BigInt(k),r=rational(points[k]!.interval);
     const expected=family==='OD'?R(n*B+i*(A-B),n*B):R(n*A,n*A-i*(A-B));
     expect(r.eq(expected)).toBe(true);
     if(k){const prev=rational(points[k-1]!.interval),step=family==='OD'?r.sub(prev):r.inv().sub(prev.inv());
      expect(r.cmp(prev)).toBe(direction==='ascending'?1:-1);
      if(delta)expect(step.eq(delta)).toBe(true);else delta=step;
     }
    }
   }
  });
  it('ED exact constant ratios and symbolic non-octave span',()=>{
   const radical=m.normalizeIntervalValue(m.makeEdStepExpr(7n,12n,R(2)));
   for(const span of [v(2),v(3),v(3,2),radical])for(const direction of ['ascending','descending'] as const){
    const s=spec('ED',span,13,direction),points=m.buildIntervalDivisionPoints(s),end=direction==='ascending'?span:m.invertIntervalValue(span);
    expect(key(points[0]!.interval)).toBe('');expect(equal(points[13]!.interval,end)).toBe(true);
    const step=m.divideIntervalValues(points[1]!.interval,points[0]!.interval);
    for(let k=1;k<=13;k++){
     expect(equal(m.divideIntervalValues(points[k]!.interval,points[k-1]!.interval),step)).toBe(true);
     expect(equal(m.powerIntervalValue(points[k]!.interval,R(13)),m.powerIntervalValue(end,R(k)))).toBe(true);
    }
   }
  });
  it('duality, direction reversal and integer refinement',()=>{
   for(const family of ['ED','OD','UD'] as const)for(const direction of ['ascending','descending'] as const)for(const span of [v(2),v(3,2),v(7,5)])for(let N=1;N<=9;N++){
    const s=spec(family,span,N,direction),points=m.buildIntervalDivisionPoints(s),dual=m.buildIntervalDivisionPoints(m.dualIntervalDivision(s)),fine=m.buildIntervalDivisionPoints(m.refineIntervalDivision(s,3));
    const reverse=m.buildIntervalDivisionPoints({...s,direction:direction==='ascending'?'descending':'ascending'}),end=points[N]!.interval;
    for(let k=0;k<=N;k++){
     expect(equal(points[k]!.interval,fine[3*k]!.interval)).toBe(true);
     expect(equal(m.composeIntervalValues(points[k]!.interval,dual[N-k]!.interval),end)).toBe(true);
     expect(equal(m.reflectIntervalDivisionValue(s,points[k]!.interval),dual[N-k]!.interval)).toBe(true);
     expect(equal(reverse[k]!.interval,m.divideIntervalValues(points[N-k]!.interval,end))).toBe(true);
    }
   }
  });
  it('exact coordinate recovery, mapping across spans and direction, non-grid coordinates',()=>{
   for(const family of ['ED','OD','UD'] as const)for(const targetFamily of ['ED','OD','UD'] as const)for(const direction of ['ascending','descending'] as const){
    const a=spec(family,v(3,2),7,direction),b=spec(targetFamily,v(3),11,direction==='ascending'?'descending':'ascending');
    for(let k=0;k<=17;k++){
     const t=R(k,17),x=m.intervalAtDivisionCoordinate(a,t),y=m.mapIntervalDivisionCoordinate(a,b,x);
     expect(m.exactDivisionCoordinate(a,x)?.eq(t)).toBe(true);
     expect(y&&equal(y,m.intervalAtDivisionCoordinate(b,t))).toBe(true);
     expect(m.exactDivisionCoordinate(b,y!)?.eq(t)).toBe(true);
     expect(Math.abs(m.approximateDivisionCoordinate(a,x)-k/17)).toBeLessThan(1e-12);
    }
   }
   expect(m.exactDivisionCoordinate(spec('ED'),v(3,2))).toBeNull();
   expect(m.mapIntervalDivisionCoordinate(spec('ED'),spec('OD'),v(3,2))).toBeNull();
   const sqrt2=m.normalizeIntervalValue(m.makeEdStepExpr(1n,2n,R(2)));
   expect(m.exactDivisionCoordinate(spec('OD'),sqrt2)).toBeNull();
   expect(m.exactDivisionCoordinate(spec('UD'),sqrt2)).toBeNull();
   expect(m.approximateDivisionCoordinate(spec('OD'),sqrt2)).toBeCloseTo(Math.sqrt(2)-1,12);
   expect(()=>m.exactDivisionCoordinate(spec('ED'),v(3))).toThrow(/outside/);
  });
  it('finite vs periodic inventories, descending qualified positions and reference frequency',()=>{
   for(const family of ['ED','OD','UD'] as const)for(const direction of ['ascending','descending'] as const){
    const s=spec(family,v(2),7,direction),points=m.buildIntervalDivisionPoints(s);
    const finite=m.createIntervalDivisionTuning({id:'f',rootHz:440,division:s,repetition:'finite'});
    const periodic=m.createIntervalDivisionTuning({id:'p',rootHz:440,division:s,repetition:'periodic'});
    expect(finite.period).toBeNull();expect(finite.members.length).toBe(8);expect(periodic.members.length).toBe(7);
    expect(finite.members.map(x=>x.id)).toEqual(Array.from({length:8},(_,i)=>'step-'+(direction==='ascending'?i:7-i)));
    for(let k=0;k<=7;k++){
     const f=m.evaluateTuningPosition(finite,{memberId:'step-'+k,periodIndex:0n});
     const p=m.evaluateTuningPosition(periodic,{memberId:'step-'+(k===7?0:k),periodIndex:direction==='descending'&&k>0?-1n:k===7?1n:0n});
     expect(equal(f.interval,points[k]!.interval)).toBe(true);expect(equal(p.interval,f.interval)).toBe(true);expect(p.hz).toBeCloseTo(f.hz,10);
    }
    for(const tuning of [finite,periodic]){
     const json=m.serializeTuningReference(tuning);expect(m.serializeTuningReference(m.deserializeTuningReference(json))).toBe(json);
    }
    expect(()=>m.evaluateTuningInventory(finite,1n)).toThrow(/no repetition/);
   }
   const od=m.createOtonalDivisionTuning({id:'od',rootHz:440,span:R(2),divisions:4,direction:'ascending',repetition:'finite'});
   const ud=m.createUtonalDivisionTuning({id:'ud',rootHz:440,span:R(2),divisions:4,direction:'descending',repetition:'finite'});
   expect(od.members.map(x=>rational(x.interval).toFractionString())).toEqual(['1/1','5/4','3/2','7/4','2/1']);
   expect(ud.members.map(x=>rational(x.interval).toFractionString())).toEqual(['1/2','4/7','2/3','4/5','1/1']);
   expect(m.evaluateTuningInventory(ud).map(x=>Math.round(x.hz))).toEqual([220,251,293,352,440]);
  });
  it('periodic repetition differs from extending arithmetic progressions',()=>{
   const t=m.createOtonalDivisionTuning({id:'od',rootHz:440,span:R(2),divisions:4,direction:'ascending',repetition:'periodic'});
   const got=m.evaluateTuningPosition(t,{memberId:'step-1',periodIndex:1n});
   expect(rational(got.interval).toFractionString()).toBe('5/2');
   expect(rational(got.interval).eq(R(9,4))).toBe(false);
   const old=m.createEqualDivisionTuning({id:'old',rootHz:440,period:v(2),divisions:12});
   const next=m.createIntervalDivisionTuning({id:'old',rootHz:440,division:spec('ED',v(2),12),repetition:'periodic'});
   expect(m.serializeTuningReference(next)).toBe(m.serializeTuningReference(old));
  });
  it('immutable snapshots, invalid policies, exact limits, and unsupported irrational OD/UD',()=>{
   const s=m.createIntervalDivision(spec('OD'));
   const points=m.buildIntervalDivisionPoints(s);
   expect(Object.isFrozen(s)&&Object.isFrozen(points)&&Object.isFrozen(points[0])&&Object.isFrozen(points[0]!.coordinate)).toBe(true);
   for(const bad of [{...s,divisions:0},{...s,divisions:513},{...s,divisions:1.5},{...s,span:v(1)},{...s,span:v(1,2)},{...s,direction:'sideways'},{...s,family:'power'},{...s,unknown:true}])expect(()=>m.createIntervalDivision(bad as source.IntervalDivisionSpec)).toThrow();
   const sqrt2=m.normalizeIntervalValue(m.makeEdStepExpr(1n,2n,R(2)));
   for(const family of ['OD','UD'] as const)expect(()=>m.createIntervalDivision(spec(family,sqrt2))).toThrow(/not rational/);
   for(const t of [R(-1,7),R(8,7),R(1,2n**256n)])expect(()=>m.intervalAtDivisionCoordinate(s,t)).toThrow();
   expect(()=>m.refineIntervalDivision(s,0)).toThrow(/refinement/);
   expect(()=>m.refineIntervalDivision(s,100)).toThrow(/refinement/);
   expect(()=>m.createIntervalDivisionTuning({id:'bad',rootHz:440,division:spec('ED',v(2),512),repetition:'finite'})).toThrow(/member count/);
   expect(()=>m.createIntervalDivisionTuning({id:'bad',rootHz:440,division:s,repetition:'implicit' as source.IntervalDivisionRepetition})).toThrow(/policy/);
   // Aggregate factoring limit: a long sequence with a large denominator.
   expect(()=>m.buildIntervalDivisionPoints(spec('OD',v(1000000009n,1000000007n),16))).toThrow(/factorization work limit/);
  });
 });
}

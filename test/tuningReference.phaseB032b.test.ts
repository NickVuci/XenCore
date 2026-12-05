import { describe, expect, it } from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(n:bigint|number,d:bigint|number=1)=>m.BigRational.from(BigInt(n),BigInt(d));
 const v=(n:bigint|number,d:bigint|number=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(n,d)));
 const ed=(k:number,n:number,p=2)=>m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(k),BigInt(n),R(p)));
 const key=m.intervalValueKey;
 const periodic=()=>m.createJustIntonationTuning({id:'ji',rootHz:440,period:R(2),members:[{id:'fifth',ratio:R(3,2)},{id:'root',ratio:R(1)},{id:'third',ratio:R(5,4),label:'major third'},{id:'alias',ratio:R(3,2)}]});
 describe('B.03.2b '+label,()=>{
  it('ED inventories and exact signed residues agree with independent integer oracle',()=>{
   for(const [div,period] of [[12,2],[22,2],[13,3]] as const){
    const t=m.createEqualDivisionTuning({id:'ed',rootHz:440,period:v(period),divisions:div});
    expect(t.members.length).toBe(div);
    for(let k=-5*div;k<5*div;k++){
     const n=Math.floor(k/div),res=((k%div)+div)%div,x=m.reduceIntervalValueToPeriod(ed(k,div,period),v(period));
     expect(x.index).toBe(BigInt(n));expect(key(x.remainder)).toBe(key(t.members[res]!.interval));
     const actual=m.evaluateTuningPosition(t,{memberId:'step-'+res,periodIndex:BigInt(n)});
     expect(Math.abs(actual.hz/(440*period**(k/div))-1)).toBeLessThan(1e-12);
    }
    expect(m.serializeTuningReference(m.deserializeTuningReference(m.serializeTuningReference(t)))).toBe(m.serializeTuningReference(t));
   }
  });
  it('symbolic nonrational period and exact boundary handling',()=>{
   const period=ed(7,12),t=m.createEqualDivisionTuning({id:'symbolic',rootHz:220,period,divisions:5});
   expect(key(t.members[1]!.interval)).toBe('2:7/60');
   expect(m.reduceIntervalValueToPeriod(period,period).index).toBe(1n);
   expect(key(m.reduceIntervalValueToPeriod(m.invertIntervalValue(period),period).remainder)).toBe('');
   expect(m.reduceIntervalValueToPeriod(m.powerIntervalValue(period,R(1000000)),period).index).toBe(1000000n);
   expect(()=>m.reduceIntervalValueToPeriod(m.powerIntervalValue(period,R(1000001)),period)).toThrow(/index limit/);
  });
  it('nonproportional period reduction matches independent rational multiplication oracle',()=>{
   for(const [pn,pd] of [[2,1],[3,1],[5,4]] as const)for(let n=1;n<=16;n++)for(let d=1;d<=16;d++){
    const P=R(pn,pd);let x=R(n,d),k=0n;
    while(x.cmp(P)>=0){x=x.div(P);k++;}
    while(x.cmp(R(1))<0){x=x.mul(P);k--;}
    const got=m.reduceIntervalValueToPeriod(v(n,d),v(pn,pd));
    expect(got.index).toBe(k);expect(m.intervalValueToRational(got.remainder).eq(x)).toBe(true);
   }
   // sqrt(3) is between (5/4)^2 and (5/4)^3, verified by squaring.
   const mixed=m.reduceIntervalValueToPeriod(ed(1,2,3),v(5,4));
   expect(mixed.index).toBe(2n);expect(key(mixed.remainder)).toBe('2:4/1;3:1/2;5:-2/1');
  });
  it('JI aliases, stable ordering, signed repetitions and exact serialization',()=>{
   const t=periodic();expect(t.members.map(x=>x.id)).toEqual(['root','third','alias','fifth']);
   const g=m.evaluateTuningInventory(t,-1n);
   expect(g.map(x=>Math.round(x.hz*1000)/1000)).toEqual([220,275,330]);
   expect(g[2]!.members.map(x=>x.memberId)).toEqual(['alias','fifth']);
   expect(g[2]!.members[0]!.periodIndex).toBe(-1n);
   expect(g[2]!.members[0]!.tuningId).toBe('ji');
   const json=m.serializeTuningReference(t),copy=m.deserializeTuningReference(json);
   expect(m.serializeTuningReference(copy)).toBe(json);
   expect(copy.members[1]!.label).toBe('major third');
   expect(Object.isFrozen(t)&&Object.isFrozen(t.members)&&Object.isFrozen(t.members[0])).toBe(true);
   expect(m.serializeTuningReference(m.createTuningReference({...{id:t.id,rootHz:t.rootHz,period:t.period},members:[...t.members].reverse()}))).toBe(json);
  });
  it('finite below-reference inventory has no implicit unison or repeats',()=>{
   const t=m.createJustIntonationTuning({id:'finite',rootHz:440,period:null,members:[{id:'low',ratio:R(1,2)},{id:'high',ratio:R(7,2)}]});
   expect(m.evaluateTuningInventory(t).map(g=>Math.round(g.hz))).toEqual([220,1540]);
   expect(()=>m.evaluateTuningInventory(t,1n)).toThrow(/no repetition/);
   expect(()=>m.evaluateTuningPosition(t,{memberId:'missing',periodIndex:0n})).toThrow(/unknown/);
   const copy=m.deserializeTuningReference(m.serializeTuningReference(t));expect(copy.period).toBeNull();
  });
  it('distinct numerical collisions reject rather than masquerade as aliases',()=>{
   const a=ed(1,12),b=m.normalizeIntervalValue(m.makeEdStepExpr(1000000000000000001n,12000000000000000000n,R(2)));
   const t=m.createTuningReference({id:'near',rootHz:440,period:null,members:[{id:'a',interval:a},{id:'b',interval:b}]});
   expect(t.members.length).toBe(2);expect(()=>m.evaluateTuningInventory(t)).toThrow(/collapse|precision/);
   const tiny=m.createTuningReference({id:'tiny',rootHz:440,period:null,members:[{id:'tiny',interval:m.powerIntervalValue(v(2),R(1,10n**25n))}]});
   expect(()=>m.evaluateTuningInventory(tiny)).toThrow(/precision/);
   const huge=m.createEqualDivisionTuning({id:'huge',rootHz:440,period:v(2),divisions:12});
   expect(()=>m.evaluateTuningPosition(huge,{memberId:'step-0',periodIndex:2000n})).toThrow();
  });
  it('serialization validates the aggregate decoder budget before emitting text',()=>{
   // Independently proven large primes: each is cheap enough alone, but
   // the aggregate proof exceeds the shared 100000 trial-division budget.
   const primes=[1000000007n,1000000009n,998244353n,1004535809n,985661441n,1000000033n,1000000087n];
   const t=m.createTuningReference({id:'proof-budget',rootHz:440,period:null,members:primes.map((p,i)=>({id:'p'+i,interval:v(p)}))});
   expect(()=>m.serializeTuningReference(t)).toThrow(/factorization work limit/);
  });
  it('strict key codec, schema validation and resource bounds',()=>{
   for(const k of ['4:1/2','2:2/4','2:0/1','3:1/1;2:1/1','2:1/1;2:1/1','02:1/1','2:1/0','2:1/01','1:1/1'])expect(()=>m.parseIntervalValueKey(k)).toThrow();
   expect(key(m.parseIntervalValueKey('2:-3/2;3:1/2'))).toBe('2:-3/2;3:1/2');
   expect(()=>m.parseIntervalValueKey('1000000016000000063:1/1')).toThrow(/work limit/);
   expect(()=>m.parseIntervalValueKeys(Array(514).fill(''))).toThrow(/batch limit/);
   const t=periodic(),raw=JSON.parse(m.serializeTuningReference(t));
   for(const bad of [{...raw,format:'wrong'},{...raw,extra:1},{...raw,rootHz:0},{...raw,members:[]},{...raw,members:[raw.members[0],raw.members[0]]},{...raw,period:''},{...raw,members:[{id:'x',interval:'2:1/1'}]},{...raw,members:[{id:'x',interval:'4:1/2'}]}])expect(()=>m.deserializeTuningReference(JSON.stringify(bad))).toThrow();
   expect(()=>m.createEqualDivisionTuning({id:'bad',rootHz:440,period:v(2),divisions:513})).toThrow(/limit/);
   expect(()=>m.createTuningReference({id:'x',rootHz:440,period:v(2),members:[{id:'below',interval:v(1,2)}]})).toThrow(/half-open/);
   expect(()=>m.evaluateTuningPositions(t,[{memberId:'root',periodIndex:0n},{memberId:'root',periodIndex:0n}])).toThrow(/duplicate/);
   expect(()=>m.evaluateTuningInventory(t,1000001n)).toThrow(/index limit/);
  });
 });
}

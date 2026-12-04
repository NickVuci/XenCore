import {describe,expect,it} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(a:number|bigint,b:number|bigint=1)=>m.BigRational.from(BigInt(a),BigInt(b));
 const v=(a:number,b:number=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(a,b)));
 const ed=(k:number,N:number,P=2)=>m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(k),BigInt(N),R(P)));
 const tuning=(N:number,P=2,rootHz=440)=>m.createEqualDivisionTuning({id:'shared-tuning',rootHz,period:v(P),divisions:N});
 const pos=(referenceId:string,memberId:string,periodIndex=0n)=>({referenceId,memberId,periodIndex});
 const member=(referenceId:string,memberId:string)=>({referenceId,memberId});
 const eq=m.equalIntervalValues;
 describe('B.03.4a '+label,()=>{
  it('independent signed ED oracle for concurrent non-octave and octave references',()=>{
   const refs=[12,22,31,13].map((N,i)=>m.createTuningPitchReference('r'+i,tuning(N,i===3?3:2),ed(i-2,N,i===3?3:2)));
   const c=m.createPitchReferenceCollection(refs);
   for(let i=0;i<refs.length;i++){const r=refs[i]!,N=r.members.length,P=i===3?3:2;for(let k=-7;k<=7;k++)for(let j=0;j<N;j++){
    const p=pos(r.id,'step-'+j,BigInt(k)),x=m.resolvePitchReferencePosition(c,p);
    expect(eq(x.interval,ed(j+N*k+i-2,N,P))).toBe(true);expect(x.rootHz).toBe(440);expect(x.reference).toBe(r);
    expect(m.qualifiedPitchPositionKey(p)).toBe(r.id+':step-'+j+':'+k);
   }}
  });
  it('exact JI aliases, distinct same-reference identities and cross-reference equality',()=>{
   const t=m.createJustIntonationTuning({id:'ji',rootHz:220,period:R(2),members:[{id:'a',ratio:R(3,2)},{id:'b',ratio:R(3,2)},{id:'root',ratio:R(1)}]});
   const a=m.createTuningPitchReference('a',t),b=m.createTuningPitchReference('b',t,v(2)),other=m.createTuningPitchReference('other',tuning(12,2,440));
   const c=m.createPitchReferenceCollection([a,b,other]);
   expect(m.comparePitchReferenceValue(c,pos('a','a'),pos('a','b'))).toBe(true);
   expect(m.comparePitchReferenceValue(c,pos('a','a',1n),pos('b','b'))).toBe(true);
   expect(m.comparePitchReferenceValue(c,pos('a','a'),pos('a','root'))).toBe(false);
   expect(m.comparePitchReferenceValue(c,pos('a','root',1n),pos('other','step-0'))).toBeNull();
   const resolved=m.resolvePitchReferencePositions(c,[pos('a','a'),pos('a','b'),pos('b','b')]);
   expect(resolved.map(x=>x.memberId)).toEqual(['a','b','b']);
  });
  it('finite reference preserves negative and non-octave intervals, no implied repetition',()=>{
   const t=m.createTuningReference({id:'finite',rootHz:330,period:null,members:[{id:'below',interval:v(2,3)},{id:'above',interval:v(7,3)}]});
   const r=m.createTuningPitchReference('finite',t,v(5,4)),c=m.createPitchReferenceCollection([r]);
   expect(eq(m.resolvePitchReferencePosition(c,pos('finite','below')).interval,v(5,6))).toBe(true);
   expect(eq(m.resolvePitchReferencePosition(c,pos('finite','above')).interval,v(35,12))).toBe(true);
   expect(()=>m.resolvePitchReferencePosition(c,pos('finite','below',-1n))).toThrow(/no repetition/);
  });
  it('scale origin and mode wrap preserved exactly, provenance not rewritten',()=>{
   const scale=m.transposeExactScale(m.createExactScale({id:'s',period:v(2),members:[{id:'a',interval:v(1)},{id:'b',interval:v(5,4)},{id:'c',interval:v(3,2)}]}),v(9,8));
   const mode=m.createExactScaleMode(scale,'b'),r=m.createScalePitchReference('s',scale,440),q=m.createScalePitchReference('m',mode,440),c=m.createPitchReferenceCollection([r,q]);
   expect(eq(q.origin,v(45,32))).toBe(true);expect(q.source.kind).toBe('scale');
   for(const id of ['b','c'])expect(m.comparePitchReferenceValue(c,pos('s',id),pos('m',id))).toBe(true);
   expect(m.comparePitchReferenceValue(c,pos('s','a'),pos('m','a',-1n))).toBe(true);
   expect(q.members.find(x=>x.id==='a')!.provenance).toBe(scale.degrees[0]!.provenance[0]);
  });
  it('collapsed MOS nominal members retained including original wrapped index',()=>{
   for(let n=5;n<=9;n++)for(let a=1;a<n;a++){
    const realization=m.realizeMosWeights(m.createMosPattern(a,n-a),'mos',v(2),R(1),R(0)),r=m.createScalePitchReference('mos',realization.scale,220),c=m.createPitchReferenceCollection([r]);
    expect(r.members.length).toBe(n);
    for(const x of realization.nominalDegrees){
     const p=m.resolvePitchReferencePosition(c,pos('mos',x.id,x.periodIndex));
     expect(eq(p.interval,x.interval)).toBe(true);expect(p.member.acousticDegreeId).toBe(x.acousticDegreeId);
    }
   }
  });
  it('independent selections, immutable updates, stable qualified keys',()=>{
   const a=m.createTuningPitchReference('a',tuning(12)),b=m.createTuningPitchReference('b',tuning(22)),c=m.createPitchReferenceCollection([a,b]);
   const visible=m.selectPitchReferenceMembers(c,[member('a','step-0')]),snap=m.selectPitchReferenceMembers(c,[member('b','step-3'),member('a','step-1')]);
   expect(visible.map(x=>x.referenceId)).toEqual(['a']);expect(snap.map(x=>x.referenceId)).toEqual(['a','b']);expect(m.selectPitchReferenceMembers(c,'none')).toEqual([]);expect(m.selectPitchReferenceMembers(c,[])).toEqual([]);
   expect(m.selectPitchReferenceMembers(c).length).toBe(34);
   const updated=m.withPitchReference(c,m.createTuningPitchReference('a',tuning(31)));
   expect(updated.references.map(x=>x.id)).toEqual(['a','b']);expect(updated.references[1]).toBe(b);expect(c.references[0]).toBe(a);
   expect(m.withPitchReference(c,a)).toBe(c);expect(m.removePitchReference(updated,'a').references).toEqual([b]);
   expect(m.createPitchReferenceCollection().references).toEqual([]);
   expect(Object.isFrozen(c)&&Object.isFrozen(c.references)&&Object.isFrozen(a)&&Object.isFrozen(a.source)&&Object.isFrozen(a.members)&&Object.isFrozen(a.members[0])&&Object.isFrozen(snap[0])).toBe(true);
   expect(m.isPitchReferenceCollection(c)).toBe(true);expect(m.isPitchReferenceCollection({...c})).toBe(false);
  });
  it('strict qualification and aggregate resource bounds',()=>{
   const a=m.createTuningPitchReference('a',tuning(12)),c=m.createPitchReferenceCollection([a]);
   expect(()=>m.createPitchReferenceCollection([a,a])).toThrow(/duplicate/);
   expect(()=>m.createPitchReferenceCollection(Array.from({length:33},(_,i)=>m.createTuningPitchReference('r'+i,tuning(1))))).toThrow(/count limit/);
   const large=tuning(512);
   expect(()=>m.createPitchReferenceCollection(Array.from({length:9},(_,i)=>m.createTuningPitchReference('r'+i,large)))).toThrow(/aggregate/);
   expect(()=>m.selectPitchReferenceMembers(c,[member('a','step-0'),member('a','step-0')])).toThrow(/duplicate/);
   expect(()=>m.selectPitchReferenceMembers(c,[member('missing','step-0')])).toThrow(/unknown reference/);
   expect(()=>m.selectPitchReferenceMembers(c,[member('a','step-12')])).toThrow(/unknown member/);
   expect(()=>m.removePitchReference(c,'missing')).toThrow(/unknown/);
   expect(()=>m.resolvePitchReferencePosition(c,pos('a','step-0',1000001n))).toThrow(/index/);
   expect(()=>m.resolvePitchReferencePosition(c,{...pos('a','step-0'),extra:true} as source.QualifiedPitchPosition)).toThrow(/fields/);
   expect(()=>m.resolvePitchReferencePositions(c,[pos('a','step-0'),pos('a','step-0')])).toThrow(/duplicate/);
   expect(()=>m.resolvePitchReferencePositions(c,Array.from({length:4097},(_,i)=>pos('a','step-0',BigInt(i))))).toThrow(/count limit/);
   expect(()=>m.resolvePitchReferencePosition({...c},pos('a','step-0'))).toThrow(/validated/);
   expect(()=>m.createScalePitchReference('s',m.createExactScale({id:'s',period:null,members:[{id:'a',interval:v(1)}]}),0)).toThrow(/positive/);
  });
 });
}

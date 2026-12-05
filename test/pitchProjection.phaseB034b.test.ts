import {describe,expect,it} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(a:number|bigint,b:number|bigint=1)=>m.BigRational.from(BigInt(a),BigInt(b));
 const v=(a:number,b=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(a,b)));
 const ed=(k:number|bigint,N:number|bigint,P=2)=>m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(k),BigInt(N),R(P)));
 const ref=(id:string,N:number,P=2,rootHz=220)=>m.createTuningPitchReference(id,m.createEqualDivisionTuning({id:'t',rootHz,period:v(P),divisions:N}));
 const finite=(id:string,rootHz:number,members:source.TuningMember[])=>m.createTuningPitchReference(id,m.createTuningReference({id:'t',rootHz,period:null,members}));
 const key=(p:source.QualifiedPitchPosition)=>p.referenceId+':'+p.memberId+':'+p.periodIndex;
 describe('B.03.4b '+label,()=>{
  it('independent brute-force ED/non-octave range and directional snapping oracle',()=>{
   const refs=[ref('a',12,2,220),ref('b',22,2,227),ref('c',13,3,234)],c=m.createPitchReferenceCollection(refs);
   const oracle=refs.flatMap((r,i)=>Array.from({length:17},(_,j)=>j-8).flatMap(k=>Array.from({length:r.members.length},(_,j)=>({key:r.id+':step-'+j+':'+k,pitch:1200*Math.log2(r.rootHz)+1200*(j+r.members.length*k)/r.members.length*Math.log2(i===2?3:2)}))));
   let seed=71279;const rand=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
   for(let i=0;i<100;i++){
    const lo=rand(9000)+4500,hi=lo+rand(1800),t=lo-300+rand(hi-lo+601),expected=oracle.filter(p=>p.pitch>=lo&&p.pitch<=hi).sort((a,b)=>a.pitch-b.pitch),actual=m.projectPitchReferenceGuides(c,lo,hi);
    const flat=actual.flatMap(g=>g.members.map(p=>({key:key(p),pitch:g.pitch})));
    expect(flat.map(p=>p.key)).toEqual(expected.map(p=>p.key));
    for(let j=0;j<flat.length;j++)expect(Math.abs(flat[j]!.pitch-expected[j]!.pitch)).toBeLessThan(1e-9);
    for(const direction of ['nearest','lower','higher'] as const){
     const best=expected.filter(p=>direction==='lower'?p.pitch<=t:direction==='higher'?p.pitch>=t:true).sort((a,b)=>Math.abs(a.pitch-t)-Math.abs(b.pitch-t)||b.pitch-a.pitch)[0];
     const got=m.snapPitchReference(c,t,{direction,minPitch:lo,maxPitch:hi});
     if(!best)expect(got).toBeNull();else expect(got!.members.map(key)).toContain(best.key);
    }
   }
  });
  it('closed boundaries and independent qualified selection, including negative indices',()=>{
   const a=ref('a',12),b=ref('b',22),c=m.createPitchReferenceCollection([a,b]),p=m.hzToPitch(220)-1200;
   const g=m.projectPitchReferenceGuides(c,p,p);expect(g.length).toBe(1);expect(g[0]!.members.map(key)).toEqual(['a:step-0:-1','b:step-0:-1']);expect(g[0]!.coincidence).toBe('exact');
   const selected=[{referenceId:'b',memberId:'step-0'}];expect(m.projectPitchReferenceGuides(c,p,p,{selection:selected})[0]!.members.map(key)).toEqual(['b:step-0:-1']);
   expect(m.snapPitchReference(c,p,{selection:'none'})).toBeNull();expect(m.projectPitchReferenceGuides(c,p,p,{selection:[]})).toEqual([]);
   expect(m.snapPitchReference(c,p,{selection:selected,minPitch:p,maxPitch:p})!.members.map(key)).toEqual(['b:step-0:-1']);
   expect(m.snapPitchReference(c,p,{selection:selected,minPitch:p+1,maxPitch:p+10})).toBeNull();
   expect(m.snapPitchReference(c,p,{direction:'lower',minPitch:p+1})).toBeNull();
   expect(m.snapPitchReference(c,p,{direction:'higher',maxPitch:p-1})).toBeNull();
  });
  it('tie policy defaults to the higher choice and supports lower choice',()=>{
   const c=m.createPitchReferenceCollection([ref('a',1,2,1)]);
   expect(m.snapPitchReference(c,600)!.pitch).toBe(1200);expect(m.snapPitchReference(c,600,{tie:'lower'})!.pitch).toBe(0);
   expect(m.snapPitchReference(c,-600)!.pitch).toBe(0);expect(m.snapPitchReference(c,-600,{tie:'lower'})!.pitch).toBe(-1200);
   expect(m.snapPitchReference(c,600,{direction:'lower'})!.pitch).toBe(0);expect(m.snapPitchReference(c,600,{direction:'higher'})!.pitch).toBe(1200);
  });
  it('finite JI, symbolic origins, mode aliases and no implicit repeats',()=>{
   const f=finite('finite',220,[{id:'low',interval:v(2,3)},{id:'hi',interval:v(5,4)}]),s=m.transposeExactScale(m.createExactScale({id:'s',period:v(2),members:[{id:'a',interval:v(1)},{id:'alias',interval:v(2)},{id:'b',interval:v(5,4)}]}),v(9,8));
   const mode=m.createScalePitchReference('mode',m.createExactScaleMode(s,'b'),220),c=m.createPitchReferenceCollection([f,mode]);
   const guides=m.projectPitchReferenceGuides(c,4000,18000);
   expect(guides.flatMap(g=>g.members).filter(p=>p.referenceId==='finite').map(key)).toEqual(['finite:low:0','finite:hi:0']);
   const p=guides.find(g=>g.members.some(p=>p.referenceId==='mode'&&p.memberId==='a'&&p.periodIndex===-1n))!;
   expect(p.members.map(key)).toContain('mode:alias:-1');expect(p.coincidence).toBe('exact');expect(p.exactGroups.length).toBe(1);
   expect(m.equalIntervalValues(p.exactGroups[0]!.interval,v(9,8))).toBe(true);
   expect(m.snapPitchReference(c,18000,{selection:[{referenceId:'finite',memberId:'hi'}],direction:'higher'})).toBeNull();
  });
  it('exact aliases versus indeterminate cross-anchor coincidence',()=>{
   const a=ref('a',1,2,1),b=ref('b',1,2,2),c=m.createPitchReferenceCollection([a,b]);
   const g=m.projectPitchReferenceGuides(c,1200,1200)[0]!;expect(g.members.map(key)).toEqual(['a:step-0:1','b:step-0:0']);expect(g.coincidence).toBe('numeric');expect(g.exactGroups.length).toBe(2);
   expect(m.snapPitchReference(c,1200)!.members.map(key)).toEqual(g.members.map(key));
   expect(Object.isFrozen(g)&&Object.isFrozen(g.members)&&Object.isFrozen(g.exactGroups[0]!.members)).toBe(true);
  });
  it('rejects distinct same-anchor collisions and unresolvable periodic spacing',()=>{
   const a=finite('a',440,[{id:'a',interval:ed(1,12)}]),b=finite('b',440,[{id:'b',interval:ed(1000000000000000001n,12000000000000000000n)}]),c=m.createPitchReferenceCollection([a,b]);
   expect(()=>m.projectPitchReferenceGuides(c,10000,11000)).toThrow(/collapse|precision/);
   expect(()=>m.snapPitchReference(c,10600)).toThrow(/collapse|precision/);
   const tiny=m.createTuningPitchReference('tiny',m.createTuningReference({id:'t',rootHz:440,period:ed(1,10n**25n),members:[{id:'a',interval:v(1)}]}));
   expect(()=>m.projectPitchReferenceGuides(m.createPitchReferenceCollection([tiny]),m.hzToPitch(440),m.hzToPitch(440))).toThrow(/precision/);
  });
  it('does not silently lose a distinct successor at a closed boundary',()=>{
   const period=ed(1n,5000000000000000n);
   const r=m.createTuningPitchReference('r',m.createTuningReference({id:'t',rootHz:1,period,members:[{id:'a',interval:v(1)}]}),v(2));
   const c=m.createPitchReferenceCollection([r]),pitch=(k:bigint)=>m.evaluateIntervalValueCents(m.resolvePitchReferencePosition(c,{referenceId:'r',memberId:'a',periodIndex:k}).interval);
   const boundary=pitch(-8n);expect(pitch(-9n)).toBeLessThan(boundary);expect(pitch(-7n)).toBe(boundary);
   expect(()=>m.projectPitchReferenceGuides(c,boundary,boundary)).toThrow(/collapse|precision/);
   expect(()=>m.snapPitchReference(c,boundary)).toThrow(/collapse|precision/);
  });
  it('density rejection is independent of bounded snapping and index-domain clipping',()=>{
   const c=m.createPitchReferenceCollection([ref('a',512,2,1)]);
   expect(()=>m.projectPitchReferenceGuides(c,-12000,12000,{maxMembers:100})).toThrow(/member count limit/);
   expect(()=>m.projectPitchReferenceGuides(c,0,1200,{maxGuides:10})).toThrow(/guide count limit/);
   expect(m.snapPitchReference(c,600.01)!.pitch).toBe(600);
   const fine=m.createTuningPitchReference('fine',m.createTuningReference({id:'t',rootHz:1,period:ed(1,1200),members:[{id:'a',interval:v(1)}]})),d=m.createPitchReferenceCollection([fine]);
   // Frequency overflow at the extreme is an explicit numerical error.
   expect(m.projectPitchReferenceGuides(d,1000001,1000002)).toEqual([]);
   expect(m.projectPitchReferenceGuides(d,-1000002,-1000001)).toEqual([]);
   expect(m.snapPitchReference(d,1000001,{minPitch:1000001})).toBeNull();
  });
  it('validates input and resource limits without altering the collection',()=>{
   const c=m.createPitchReferenceCollection([ref('a',12)]);
   expect(()=>m.projectPitchReferenceGuides(c,2,1)).toThrow(/range/);expect(()=>m.projectPitchReferenceGuides(c,0,Infinity)).toThrow(/finite/);
   expect(()=>m.snapPitchReference(c,NaN)).toThrow(/finite/);expect(()=>m.snapPitchReference(c,0,{minPitch:2,maxPitch:1})).toThrow(/range/);
   expect(()=>m.snapPitchReference(c,0,{selection:[{referenceId:'a',memberId:'missing'}]})).toThrow(/unknown/);
   expect(()=>m.projectPitchReferenceGuides(c,0,100,{maxGuides:0})).toThrow(/limit/);
   expect(()=>m.projectPitchReferenceGuides(c,0,100,{maxMembers:16385})).toThrow(/limit/);
   expect(()=>m.projectPitchReferenceGuides({...c},0,100)).toThrow(/validated/);
   expect(m.snapPitchReference(m.createPitchReferenceCollection(),0)).toBeNull();
   expect(c.references.length).toBe(1);
  });
 });
}

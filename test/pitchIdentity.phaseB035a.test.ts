import {describe,it,expect} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const)describe(label+' pitch identity',()=>{
 const ratio=(n:bigint,d=1n)=>m.normalizeIntervalValue(m.makeRationalExpr(m.BigRational.from(n,d)));
 const context=(hz:number)=>{const t=m.createEqualDivisionTuning({id:'t',rootHz:hz,period:ratio(2n),divisions:12});return m.createPitchIdentityContext([{id:'r',hz},{id:'other',hz}],m.createPitchReferenceCollection([m.createTuningPitchReference('t',t)]),[{referenceId:'t',rootId:'r'}]);};
 it('absolute independent, interval and degree follow root',()=>{for(const hz of [32,110,220,440,1000]){const c=context(hz);expect(m.resolveMusicalPitch(c,m.absolutePitchIdentity(9000)).pitch).toBe(9000);expect(m.resolveMusicalPitch(c,m.intervalPitchIdentity('r',ratio(3n,2n))).hz).toBeCloseTo(hz*1.5,9);for(let k=-3;k<=3;k++)for(let i=0;i<12;i++){const a=m.degreePitchIdentity({referenceId:'t',memberId:'step-'+i,periodIndex:BigInt(k)});expect(m.resolveMusicalPitch(c,a).pitch).toBeCloseTo(1200*Math.log2(hz)+100*i+1200*k,9);}}});
 it('exact equality only within shared root identity',()=>{const c=context(220),a=m.intervalPitchIdentity('r',ratio(2n)),b=m.degreePitchIdentity({referenceId:'t',memberId:'step-0',periodIndex:1n});expect(m.compareMusicalPitchExact(c,a,b)).toBe(true);expect(m.compareMusicalPitchExact(c,a,m.intervalPitchIdentity('other',ratio(2n)))).toBeNull();expect(m.compareMusicalPitchExact(c,a,m.absolutePitchIdentity(9000))).toBeNull();});
 it('exact comparison does not require playable numerical realization',()=>{
 const c=context(220),huge=m.powerIntervalValue(ratio(2n),m.BigRational.from(2000n)),tiny=m.powerIntervalValue(ratio(2n),m.BigRational.from(1n,10n**20n));
 const a=m.intervalPitchIdentity('r',huge),b=m.intervalPitchIdentity('r',huge),d=m.intervalPitchIdentity('r',tiny);
 expect(m.compareMusicalPitchExact(c,a,b)).toBe(true);expect(m.compareMusicalPitchExact(c,a,d)).toBe(false);
 expect(m.compareMusicalPitchExact(c,a,m.intervalPitchIdentity('other',huge))).toBeNull();
 expect(()=>m.resolveMusicalPitch(c,a)).toThrow();expect(()=>m.resolveMusicalPitch(c,d)).toThrow();
 });
 it('rejects unresolved and forged identities and inconsistent root bindings',()=>{const c=context(220);expect(()=>m.resolveMusicalPitch(c,m.intervalPitchIdentity('missing',ratio(1n)))).toThrow();expect(()=>m.resolveMusicalPitch(c,{kind:'absolute',pitch:9000})).toThrow();expect(()=>m.createPitchIdentityContext([{id:'r',hz:221}],c.collection,c.bindings)).toThrow();expect(()=>m.createPitchIdentityContext([{id:'r',hz:220},{id:'r',hz:220}],c.collection,c.bindings)).toThrow();expect(Object.isFrozen(c.roots[0])).toBe(true);});
});

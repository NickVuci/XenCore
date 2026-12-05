import {describe,expect,it} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(a:number|bigint,b:number|bigint=1)=>m.BigRational.from(BigInt(a),BigInt(b));
 const v=(a:number|bigint,b:number|bigint=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(a,b)));
 const ed=(a:number|bigint,b:number,p=2)=>m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(a),BigInt(b),R(p)));
 const key=m.intervalValueKey,eq=m.equalIntervalValues;
 const product=(steps:readonly source.SymbolicScaleStep[])=>steps.reduce((x,s)=>m.composeIntervalValues(x,s.interval),v(1));
 describe('B.03.3a '+label,()=>{
  it('explicit symbolic scales reduce exact intervals, keep aliases and omit implicit unison',()=>{
   const s=m.createExactScale({id:'x',period:v(2),members:[{id:'b',interval:ed(25,22)},{id:'a',interval:ed(3,22)},{id:'c',interval:ed(-1,22)}]});
   expect(s.degrees.map(d=>key(d.interval))).toEqual(['2:3/22','2:21/22']);
   expect(s.degrees[0]!.id).toBe('a');expect(s.degrees[0]!.provenance.map(p=>[p.id,p.periodIndex])).toEqual([['a',0n],['b',1n]]);
   expect(s.degrees[1]!.provenance[0]!.periodIndex).toBe(-1n);
   expect(eq(product(m.exactScaleSteps(s)),v(2))).toBe(true);
   expect(Object.isFrozen(s)&&Object.isFrozen(s.degrees)&&Object.isFrozen(s.degrees[0]!.provenance[0])).toBe(true);
  });
  it('generator residue and rotation oracle in 12edo, 22edo, 31edo and 13edt',()=>{
   for(const [N,P] of [[12,2],[22,2],[31,2],[13,3]] as const)for(const g of [1,3,5,7,13,-4])for(const start of [-5,0,3]){
    const count=9,s=m.createGeneratorScale({id:'chain',period:v(P),generator:ed(g,N,P),start:BigInt(start),count});
    const residues=Array.from(new Set(Array.from({length:count},(_,i)=>((g*(i+start)%N)+N)%N))).sort((a,b)=>a-b);
    expect(s.degrees.map(d=>key(d.interval))).toEqual(residues.map(x=>key(ed(x,N,P))));
    expect(s.degrees.flatMap(d=>d.provenance).length).toBe(count);
    for(let i=0;i<residues.length;i++){
     const root=s.degrees[i]!,mode=m.createExactScaleMode(s,root.id);
     const ordered=residues.slice(i).concat(residues.slice(0,i));
     expect(mode.degrees.map(d=>key(d.interval))).toEqual(ordered.map(x=>key(ed((x-residues[i]!+N)%N,N,P))));
     expect(mode.degrees.map(d=>d.id)).toEqual(s.degrees.slice(i).concat(s.degrees.slice(0,i)).map(d=>d.id));
     expect(eq(product(m.exactScaleSteps(mode)),v(P))).toBe(true);
     const rotated=m.rotateExactScaleMode(mode,-1);expect(rotated.rootDegreeId).toBe(s.degrees[(i+residues.length-1)%residues.length]!.id);
     expect(m.rotateExactScaleMode(mode,residues.length).rootDegreeId).toBe(root.id);
    }
   }
  });
  it('seven-note fifth-chain in 22edo and repeated generator occurrences',()=>{
   const s=m.createGeneratorScale({id:'22',period:v(2),generator:ed(13,22),start:0n,count:7});
   expect(s.degrees.map(x=>key(x.interval))).toEqual([0,4,8,12,13,17,21].map(k=>key(ed(k,22))));
   // Compute expected residues independently (rather than trust a named pattern).
   expect(s.degrees.map(x=>key(x.interval))).toEqual(Array.from({length:7},(_,k)=>k*13%22).sort((a,b)=>a-b).map(k=>key(ed(k,22))));
   const repeated=m.createGeneratorScale({id:'repeat',period:v(2),generator:ed(4,12),start:-2n,count:9});
   expect(repeated.degrees.length).toBe(3);expect(repeated.degrees.map(d=>d.provenance.length)).toEqual([3,3,3]);
   for(const d of repeated.degrees)for(const p of d.provenance){expect(p.kind).toBe('generator');if(p.kind==='generator')expect(eq(p.source,ed(4n*p.exponent,12))).toBe(true);}
  });
  it('independent JI chain reduction with signed start and nonunison seed',()=>{
   const P=R(2),g=R(3,2),seed=R(5,4);
   let value=seed.div(g).div(g).div(g);
   const expected:string[]=[];
   for(let i=0;i<8;i++){let x=value;while(x.cmp(P)>=0)x=x.div(P);while(x.cmp(R(1))<0)x=x.mul(P);expected.push(x.toFractionString());value=value.mul(g);}
   const s=m.createGeneratorScale({id:'ji',period:v(2),generator:v(3,2),seed:v(5,4),start:-3n,count:8});
   expect(s.degrees.map(d=>m.intervalValueToRational(d.interval).toFractionString()).sort()).toEqual(expected.sort());
   expect(eq(product(m.exactScaleSteps(s)),v(2))).toBe(true);
  });
  it('tuning selection retains aliases, reference and stable identities',()=>{
   const tuning=m.createJustIntonationTuning({id:'ji',rootHz:440,period:R(2),members:[{id:'root',ratio:R(1)},{id:'third',ratio:R(5,4)},{id:'fifth',ratio:R(3,2)},{id:'alias',ratio:R(3,2)}]});
   const s=m.createScaleFromTuning('subset',tuning,['fifth','third','alias']);
   expect(s.degrees.map(d=>d.id)).toEqual(['third','alias']);
   expect(s.degrees[1]!.provenance.map(p=>p.id)).toEqual(['alias','fifth']);
   const p=s.degrees[0]!.provenance[0]!;expect(p.kind).toBe('tuning');if(p.kind==='tuning')expect(p.tuning).toBe(tuning);
   expect(m.createScaleFromTuning('subset',tuning,['alias','fifth','third']).degrees.map(d=>d.id)).toEqual(s.degrees.map(d=>d.id));
   expect(()=>m.createScaleFromTuning('x',tuning,['missing'])).toThrow(/unknown/);
   expect(()=>m.createScaleFromTuning('x',tuning,['third','third'])).toThrow(/duplicate/);
  });
  it('mode re-root differs from transposition; rotations close and preserve provenance',()=>{
   const s=m.createExactScale({id:'x',period:v(2),members:[{id:'a',interval:v(5,4)},{id:'b',interval:v(3,2)}]});
   const mode=m.createExactScaleMode(s,'b');expect(eq(mode.origin,v(3,2))).toBe(true);expect(mode.degrees.map(d=>key(d.interval))).toEqual([key(v(1)),key(v(5,3))]);
   expect(m.rotateExactScaleMode(mode,2).origin).toEqual(mode.origin);
   const t=m.transposeExactScale(s,v(9,8)),tm=m.transposeExactScaleMode(mode,v(9,8));
   expect(eq(m.exactScaleDegreeValue(t,'a'),v(45,32))).toBe(true);
   expect(t.degrees[0]).toBe(s.degrees[0]);expect(tm.degrees[0]!.provenance).toBe(mode.degrees[0]!.provenance);
   expect(eq(tm.origin,v(27,16))).toBe(true);expect(tm.degrees.map(d=>key(d.interval))).toEqual(mode.degrees.map(d=>key(d.interval)));
  });
  it('finite scale and finite re-root do not wrap',()=>{
   const s=m.createExactScale({id:'finite',period:null,members:[{id:'a',interval:v(1,2)},{id:'b',interval:v(3,2)},{id:'c',interval:v(5,2)}]});
   const mode=m.createExactScaleMode(s,'b');
   expect(mode.degrees.map(d=>key(d.interval))).toEqual([key(v(1,3)),key(v(1)),key(v(5,3))]);
   expect(m.exactScaleSteps(mode).map(s=>key(s.interval))).toEqual([key(v(3)),key(v(5,3))]);
   expect(()=>m.rotateExactScaleMode(mode,1)).toThrow(/finite/);
   const single=m.createExactScale({id:'single',period:v(3),members:[{id:'a',interval:v(2)}]});
   expect(eq(m.exactScaleSteps(single)[0]!.interval,v(3))).toBe(true);
  });
  it('tempered scale retains original JI intervals and mapped coordinates at coincident degrees',()=>{
   const map=m.createRegularTemperamentMapping(m.createPrimeTemperamentSubgroup([2n,3n,5n]),[[1n,1n,0n],[0n,1n,4n]]);
   const tuning=m.createTemperamentGeneratorTuning(map,[v(2),m.powerIntervalValue(v(5),R(1,4))]);
   const s=m.createScaleFromTemperament({id:'mt',period:v(2),tuning,members:[{id:'a',interval:v(5,4)},{id:'b',interval:v(81,64)},{id:'f',interval:v(3,2)}]});
   expect(s.degrees.length).toBe(2);const aliases=s.degrees[0]!.provenance;
   expect(aliases.map(p=>key(p.source))).toEqual([key(v(5,4)),key(v(81,64))]);
   for(const p of aliases){expect(p.kind).toBe('temperament');if(p.kind==='temperament')expect(p.realization.generatorCoordinates).toEqual([-2n,4n]);}
   expect(eq(product(m.exactScaleSteps(s)),v(2))).toBe(true);
  });
  it('legacy rational cyclic wrap corrected for nonunison and singleton',()=>{
   const r=(a:number,b:number=1)=>m.makeRationalExpr(R(a,b));
   for(const members of [[r(5,4),r(3,2)],[r(5,4)]]){
    const s=m.buildScaleFromIntervals({period:r(2),intervals:members,includeUnison:false});
    const steps=m.buildExactScaleStepPattern(s).cyclicSteps;
    expect(steps.map(x=>x.size.toFractionString())).toEqual(members.length===1?['2/1']:['6/5','5/3']);
    expect(steps.reduce((p,x)=>p.mul(x.size),R(1)).eq(R(2))).toBe(true);
   }
  });
  it('invalid inputs and bounds reject explicitly',()=>{
   expect(()=>m.createExactScale({id:'empty',period:v(2),members:[]})).toThrow(/empty/);
   expect(()=>m.createExactScale({id:'x',period:v(1),members:[{id:'a',interval:v(1)}]})).toThrow(/period/);
   expect(()=>m.createExactScale({id:'x',period:null,members:[{id:'a',interval:v(1)},{id:'a',interval:v(2)}]})).toThrow(/duplicate/);
   expect(()=>m.createGeneratorScale({id:'x',period:v(2),generator:ed(1,12),start:0n,count:513})).toThrow(/count/);
   expect(()=>m.createGeneratorScale({id:'x',period:v(2),generator:ed(1,12),start:1000000n,count:2})).toThrow(/index/);
   const s=m.createExactScale({id:'x',period:v(2),members:[{id:'a',interval:v(1)}]});
   expect(()=>m.createExactScaleMode(s,'missing')).toThrow(/unknown/);expect(()=>m.exactScaleSteps({...s})).toThrow(/validated/);
  });
 });
}

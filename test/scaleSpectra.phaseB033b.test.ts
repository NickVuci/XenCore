import {describe,expect,it} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(a:number,b=1)=>m.BigRational.from(BigInt(a),BigInt(b));
 const r=(a:number,b=1)=>m.makeRationalExpr(R(a,b));
 const v=(a:number,b=1)=>m.normalizeIntervalValue(r(a,b));
 const ed=(k:number,N:number)=>m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(k),BigInt(N),R(2)));
 const key=m.intervalValueKey;
 const scale=(xs:number[],N:number)=>m.createExactScale({id:'s',period:v(2),members:xs.map(k=>({id:'d'+k,interval:ed(k,N)}))});
 const ji=(xs:[number,number][],P:number|null=2)=>m.createExactScale({id:'ji',period:P===null?null:v(P),members:xs.map(([a,b],i)=>({id:'d'+i,interval:v(a,b)}))});
 describe('B.03.3b '+label,()=>{
  it('exhaustive EDO spectra, multiplicities, classification and independent chain oracle',()=>{
   for(let N=2;N<=9;N++)for(let mask=1;mask<1<<N;mask+=2){
    const xs=Array.from({length:N},(_,i)=>i).filter(i=>mask&(1<<i)),n=xs.length,a=m.analyzeExactScale(scale(xs,N));
    const rows=Array.from({length:n-1},(_,i)=>xs.map((x,j)=>(xs[(j+i+1)%n]!-x+N)%N));
    const sets=rows.map(row=>[...new Set(row)].sort((x,y)=>x-y)),adj=n===1?1:sets[0]!.length,max=Math.max(0,...sets.map(x=>x.length));
    expect(a.spectra.map(s=>s.specific.map(x=>key(x.interval)))).toEqual(sets.map(row=>row.map(k=>key(ed(k,N)))));
    for(let i=0;i<rows.length;i++)for(let j=0;j<sets[i]!.length;j++){
     const starts=rows[i]!.flatMap((x,k)=>x===sets[i]![j]?[k]:[]);
     expect(a.spectra[i]!.specific[j]!.starts).toEqual(starts);expect(a.spectra[i]!.specific[j]!.count).toBe(starts.length);
    }
    expect(a.adjacentVariety).toBe(adj);expect(a.maximumVariety).toBe(max);
    expect(a.meanVariety.eq(R(sets.reduce((a,b)=>a+b.length,0),sets.length||1))).toBe(true);
    expect(a.isMyhill).toBe(n>=2&&sets.every(x=>x.length===2));expect(a.isMos).toBe(adj===2&&max===2);
    expect(a.isConstantStructure).toBe(sets.flat().length===new Set(sets.flat()).size);
    expect(a.isProper).toBe(sets.every((x,i)=>i===0||sets[i-1]![sets[i-1]!.length-1]!<=x[0]!));
    expect(a.isStrictlyProper).toBe(sets.every((x,i)=>i===0||sets[i-1]![sets[i-1]!.length-1]!<x[0]!));
    let generated=false,well=false;
    if(n>=2)for(let g=1;g<N;g++)for(const start of xs){
     const chain=Array.from({length:n},(_,i)=>(start+i*g)%N);
     if(new Set(chain).size!==n||chain.some(x=>!xs.includes(x)))continue;
     generated=true;
     const distances=chain.slice(1).map((x,i)=>(xs.indexOf(x)-xs.indexOf(chain[i]!)+n)%n);
     if(distances.every(x=>x===distances[0]))well=true;
    }
    expect(a.generator!==null).toBe(generated);expect(a.isWellFormed).toBe(well);
   }
  });
  it('strict, repeated, equal-step and LLss counterexample',()=>{
   const a=m.analyzeExactScale(ji([[1,1],[3,2],[9,4],[3,1]],4));expect(a.adjacentVariety).toBe(2);expect(a.maximumVariety).toBe(3);expect(a.isMos).toBe(false);
   const strict=m.analyzeExactScale(scale([0,2,4,5,7,9,11],12));expect(strict.isMyhill).toBe(true);expect(strict.isStrictMos).toBe(true);expect(strict.isWellFormed).toBe(true);expect(strict.notation).toBe('5L 2s');
   const multi=m.analyzeExactScale(scale([0,2,3,5],6));expect(multi.isMos).toBe(true);expect(multi.isMultiMos).toBe(true);expect(multi.isMyhill).toBe(false);expect(multi.minimalWordLength).toBe(2);expect(multi.isWellFormed).toBe(false);
   const equal=m.analyzeExactScale(scale([0,3,6,9],12));expect(equal.isEqualStep).toBe(true);expect(equal.isMos).toBe(false);expect(equal.isWellFormed).toBe(true);
   const singleton=m.analyzeExactScale(scale([3],12));expect(singleton.isMyhill).toBe(false);expect(singleton.isWellFormed).toBe(false);expect(singleton.maximumVariety).toBe(0);expect(singleton.adjacentVariety).toBe(1);
  });
  it('JI constant structure and proper versus strictly proper',()=>{
   const a=m.analyzeExactScale(ji([[1,1],[5,4],[3,2]]));expect(a.isConstantStructure).toBe(true);expect(a.isStrictlyProper).toBe(true);
   expect(a.spectra.map(x=>x.specific.map(y=>m.intervalValueToRational(y.interval).toFractionString()))).toEqual([['6/5','5/4','4/3'],['3/2','8/5','5/3']]);
   const dia=m.analyzeExactScale(scale([0,2,4,5,7,9,11],12));expect(dia.isProper).toBe(true);expect(dia.isStrictlyProper).toBe(false);expect(dia.isConstantStructure).toBe(false);
   expect(m.analyzeExactScale(scale([0,1,2,6],12)).isProper).toBe(false);
  });
  it('finite spectra do not wrap and cyclic predicates are inapplicable',()=>{
   const s=ji([[1,2],[1,1],[3,2],[2,1]],null),a=m.analyzeExactScale(s);
   expect(a.periodic).toBe(false);expect(a.isMyhill).toBeNull();expect(a.isMos).toBeNull();expect(a.isWellFormed).toBeNull();
   expect(a.spectra.map(row=>row.specific.reduce((z,x)=>z+x.count,0))).toEqual([3,2,1]);
   const mode=m.createExactScaleMode(s,'d2');expect(m.compareExactScaleGeometry(s,mode).sameReferenceCollection).toBe(true);expect(m.compareExactScaleGeometry(s,mode).sameRootedShape).toBe(false);
  });
  it('rotation, translation and common-reference equivalence',()=>{
   const s=scale([0,2,4,5,7,9,11],12),mode=m.createExactScaleMode(s,'d2'),c=m.compareExactScaleGeometry(s,mode);
   expect(c.sameReferenceCollection).toBe(true);expect(c.sameRootedShape).toBe(false);expect(c.transpositionEquivalent).toBe(true);expect(c.rotationOffsets).toEqual([6]);
   const d=m.compareExactScaleGeometry(s,m.transposeExactScale(s,ed(1,12)));expect(d.sameOrderedValues).toBe(true);expect(d.sameRootedShape).toBe(true);expect(d.sameReferenceCollection).toBe(false);expect(d.transpositionEquivalent).toBe(true);
   expect(m.compareExactScaleGeometry(s,scale([0,1,4,5,7,9,11],12)).transpositionEquivalent).toBe(false);
   const e=scale([0,3,6,9],12);expect(m.compareExactScaleGeometry(e,e).rotationOffsets).toEqual([0,1,2,3]);
   expect(m.compareExactScaleGeometry(s,ji([[1,1],[3,2]],3)).samePeriod).toBe(false);
  });
  it('MOS and CS are correct; adjacent MV2/MV3 analysis is available',()=>{
   const llss=m.buildScaleFromIntervals({period:r(4),intervals:[r(3,2),r(9,4),r(3)]});
   expect(m.analyzeMv2(llss).isMv2).toBe(true);expect(m.analyzeMv2(llss).isMos).toBe(false);
   const equal=m.buildScaleFromIntervals({period:r(9,4),intervals:[r(3,2)]});expect(m.analyzeMv2(equal).isMv2).toBe(true);expect(m.analyzeMv2(equal).isMos).toBe(false);
   const triad=m.buildScaleFromIntervals({period:r(2),intervals:[r(5,4),r(3,2)]});expect(m.analyzeConstantStructure(triad).isConstantStructure).toBe(true);expect(m.analyzeMv3(triad).isMv3).toBe(true);
   const overlap=m.buildScaleFromIntervals({period:r(8),intervals:[r(2),r(3),r(4)]});expect(m.analyzeConstantStructure(overlap).isConstantStructure).toBe(false);
  });
  it('bounded spectra and validated inputs',()=>{
   const s=m.createGeneratorScale({id:'large',period:v(2),generator:ed(1,512),start:0n,count:512});
   expect(()=>m.exactGenericIntervalSpectra(s)).toThrow(/pair work limit/);expect(()=>m.analyzeExactScale({...s})).toThrow(/validated/);
  });
 });
}

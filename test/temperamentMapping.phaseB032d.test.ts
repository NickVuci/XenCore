import {describe,expect,it} from 'vitest';
import * as source from '../src/index';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const browser=await import(pathToFileURL(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../public/xen-tune-core.browser.js')).href) as typeof source;
function abs(x:bigint){return x<0n?-x:x;}
function gcd(a:bigint,b:bigint):bigint{a=abs(a);b=abs(b);while(b){const r=a%b;a=b;b=r;}return a;}
function determinant(a:bigint[][]):bigint{
 if(!a.length)return 1n;
 return a[0]!.reduce((sum,x,j)=>sum+(j%2?-1n:1n)*x*determinant(a.slice(1).map(row=>row.filter((_,k)=>k!==j))),0n);
}
function combinations(n:number,k:number,start=0):number[][]{
 if(k===0)return [[]];
 const out:number[][]=[];for(let i=start;i<=n-k;i++)for(const tail of combinations(n,k-1,i+1))out.push([i,...tail]);return out;
}
function minorsGcd(rows:bigint[][],cols:number){return combinations(cols,rows.length).reduce((g,idx)=>gcd(g,determinant(rows.map(row=>idx.map(j=>row[j]!)))),0n);}
for(const [label,m] of [['source',source],['browser',browser]] as const){
 const R=(n:bigint|number,d:bigint|number=1)=>m.BigRational.from(BigInt(n),BigInt(d));
 const v=(n:bigint|number,d:bigint|number=1)=>m.normalizeIntervalValue(m.makeRationalExpr(R(n,d)));
 const s=()=>m.createPrimeTemperamentSubgroup([2n,3n,5n]);
 const eq=m.equalIntervalValues;
 describe('B.03.2d '+label,()=>{
  it('prime and composite subgroup membership is over integers, not rational span',()=>{
   const b=m.createTemperamentSubgroup([v(2),v(3),v(7,5)]);
   expect(m.subgroupCoordinates(b,v(7,5))).toEqual([0n,0n,1n]);
   expect(m.subgroupCoordinates(b,v(42,5))).toEqual([1n,1n,1n]);
   expect(m.subgroupCoordinates(b,v(5))).toBeNull();expect(m.subgroupCoordinates(b,v(7))).toBeNull();
   expect(m.subgroupCoordinates(b,v(5,42))).toEqual([-1n,-1n,-1n]);
   expect(eq(m.intervalFromSubgroupCoordinates(b,[-1n,2n,3n]),v(3087,250))).toBe(true);
   const even=m.createTemperamentSubgroup([v(4),v(3)]);
   expect(m.subgroupCoordinates(even,v(2))).toBeNull();expect(m.subgroupCoordinates(even,v(12))).toEqual([1n,1n]);
   const mixed=m.createTemperamentSubgroup([v(6),v(10),v(15)]);
   expect(m.subgroupCoordinates(mixed,v(2))).toBeNull();expect(m.subgroupCoordinates(mixed,v(60))).toEqual([1n,1n,0n]);
   expect(m.subgroupCoordinates(s(),m.normalizeIntervalValue(m.makeEdStepExpr(1n,12n,R(2))))).toBeNull();
  });
  it('5-limit quarter-comma meantone maps syntonic comma to zero',()=>{
   const map=m.createRegularTemperamentMapping(s(),[[1n,1n,0n],[0n,1n,4n]]);
   expect(map.rank).toBe(2);expect(map.nullity).toBe(1);expect(map.primitive).toBe(true);
   expect(m.mapTemperamentInterval(map,v(3,2)).generatorCoordinates).toEqual([0n,1n]);
   expect(m.mapTemperamentInterval(map,v(5,4)).generatorCoordinates).toEqual([-2n,4n]);
   expect(m.isTemperedComma(map,v(81,80))).toBe(true);expect(m.isTemperedComma(map,v(128,125))).toBe(false);
   const kernel=m.temperamentKernelBasis(map);expect(m.validateTemperamentKernelBasis(map,kernel).complete).toBe(true);
   expect(m.validateTemperamentKernelBasis(map,[[-4n,4n,-1n]])).toEqual({complete:true,rank:1,index:1n});
   expect(m.validateTemperamentKernelBasis(map,[[-8n,8n,-2n]])).toEqual({complete:false,rank:1,index:2n});
   const tuning=m.createTemperamentGeneratorTuning(map,[v(2),m.powerIntervalValue(v(5),R(1,4))]);
   // Four generators must equal 5/1; octave-subtract twice for 5/4.
   const third=m.realizeTemperamentInterval(tuning,v(5,4)),pyth=m.realizeTemperamentInterval(tuning,v(81,64));
   expect(eq(third.interval,v(5,4))).toBe(true);expect(eq(pyth.interval,third.interval)).toBe(true);
   expect(eq(third.source,pyth.source)).toBe(false);expect(third.generatorCoordinates).toEqual(pyth.generatorCoordinates);
   expect(eq(m.realizeTemperamentInterval(tuning,v(81,80)).interval,v(1))).toBe(true);
  });
  it('12edo and 22edo rank-one mappings, non-octave realization, signed coordinates',()=>{
   for(const [N,three,five] of [[12,19,28],[22,35,51]] as const){
    const map=m.createRegularTemperamentMapping(s(),[[BigInt(N),BigInt(three),BigInt(five)]]);
    const tuning=m.createTemperamentGeneratorTuning(map,[m.normalizeIntervalValue(m.makeEdStepExpr(1n,BigInt(N),R(2)))]);
    for(let a=-3;a<=3;a++)for(let b=-3;b<=3;b++)for(let c=-3;c<=3;c++){
     const coords=[BigInt(a),BigInt(b),BigInt(c)],input=m.intervalFromSubgroupCoordinates(map.subgroup,coords),k=N*a+three*b+five*c;
     const out=m.realizeTemperamentInterval(tuning,input);
     expect(out.generatorCoordinates).toEqual([BigInt(k)]);
     expect(eq(out.interval,m.normalizeIntervalValue(m.makeEdStepExpr(BigInt(k),BigInt(N),R(2))))).toBe(true);
    }
    expect(m.validateTemperamentKernelBasis(map,m.temperamentKernelBasis(map)).complete).toBe(true);
   }
   const tritave=m.createRegularTemperamentMapping(m.createPrimeTemperamentSubgroup([3n,5n,7n]),[[13n,19n,23n]]);
   const tuning=m.createTemperamentGeneratorTuning(tritave,[m.normalizeIntervalValue(m.makeEdStepExpr(1n,13n,R(3)))]);
   expect(eq(m.realizeTemperamentInterval(tuning,v(3)).interval,v(3))).toBe(true);
  });
  it('nonprimitive image, dependent rows and nonsaturated comma lists are distinguished',()=>{
   const map=m.createRegularTemperamentMapping(s(),[[2n,4n,6n]]);
   expect(map.imageIndex).toBe(2n);expect(map.primitive).toBe(false);
   expect(m.validateTemperamentKernelBasis(map,m.temperamentKernelBasis(map)).complete).toBe(true);
   const simple=m.createRegularTemperamentMapping(s(),[[2n,3n,5n]]);
   const k=m.temperamentKernelBasis(simple);
   expect(m.validateTemperamentKernelBasis(simple,k.map(row=>row.map(x=>2n*x)))).toEqual({complete:false,rank:2,index:4n});
   expect(m.validateTemperamentKernelBasis(simple,[k[0]!])).toEqual({complete:false,rank:1,index:null});
   expect(()=>m.validateTemperamentKernelBasis(simple,[k[0]!,k[0]!])).toThrow(/dependent/);
   expect(()=>m.validateTemperamentKernelBasis(simple,[[1n,0n,0n]])).toThrow(/not in mapping kernel/);
   const identity=m.createRegularTemperamentMapping(s(),[[1n,0n,0n],[0n,1n,0n],[0n,0n,1n]]);
   expect(m.temperamentKernelBasis(identity)).toEqual([]);expect(m.validateTemperamentKernelBasis(identity,[]).complete).toBe(true);
  });
  it('independent maximal-minor oracle verifies rank, image index and saturation',()=>{
   let seed=71431;const rand=(n:number)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
   const subgroup=m.createPrimeTemperamentSubgroup([2n,3n,5n,7n]);
   for(let i=0;i<160;i++){
    const rows=Array.from({length:1+rand(4)},()=>Array.from({length:4},()=>BigInt(rand(17)-8)));
    const index=minorsGcd(rows,4);
    if(!index){expect(()=>m.createRegularTemperamentMapping(subgroup,rows)).toThrow(/full row rank/);continue;}
    const map=m.createRegularTemperamentMapping(subgroup,rows);expect(map.imageIndex).toBe(index);
    const k=m.temperamentKernelBasis(map);expect(k.length).toBe(4-rows.length);
    // A rank-k lattice is primitive iff gcd of maximal minors is one.
    expect(minorsGcd(k.map(r=>[...r]),4)).toBe(1n);
    for(const c of k)for(const row of rows)expect(row.reduce((sum,x,j)=>sum+x*c[j]!,0n)).toBe(0n);
    expect(m.validateTemperamentKernelBasis(map,k).complete).toBe(true);
   }
  });
  it('independent integer subgroup oracle and homomorphic mapping',()=>{
   const b=m.createTemperamentSubgroup([v(6),v(10),v(15)]),map=m.createRegularTemperamentMapping(b,[[1n,2n,3n],[0n,-1n,1n]]);
   // Ambient monzo [a,b,c]=[x+y,x+z,y+z]; solve by half sums.
   for(let a=-4;a<=4;a++)for(let bb=-4;bb<=4;bb++)for(let c=-4;c<=4;c++){
    const x=a+bb-c,y=a-bb+c,z=-a+bb+c;
    let input=v(1);for(const [p,k] of [[2,a],[3,bb],[5,c]])input=m.composeIntervalValues(input,m.powerIntervalValue(v(p!),R(k!)));
    const got=m.subgroupCoordinates(b,input);
    if(x%2||y%2||z%2)expect(got).toBeNull();
    else{expect(got).toEqual([BigInt(x/2),BigInt(y/2),BigInt(z/2)]);expect(m.mapTemperamentInterval(map,input).generatorCoordinates).toEqual([BigInt((x+2*y+3*z)/2),BigInt((-y+z)/2)]);}
   }
  });
  it('explicit realization collisions do not change abstract mapping rank or kernel',()=>{
   const map=m.createRegularTemperamentMapping(s(),[[1n,1n,0n],[0n,1n,4n]]);
   const tuning=m.createTemperamentGeneratorTuning(map,[v(2),m.normalizeIntervalValue(m.makeEdStepExpr(7n,12n,R(2)))]);
   // 12 fifths - 7 octaves: acoustic unison, but abstract vector nonzero.
   const coords=[-7n,12n];expect(eq(m.realizeTemperamentCoordinates(tuning,coords),v(1))).toBe(true);
   expect(map.rank).toBe(2);expect(m.isTemperedComma(map,v(531441,524288))).toBe(false);
  });
  it('immutability, input validation and computational bounds',()=>{
   const subgroup=s(),rows=[[12n,19n,28n]],map=m.createRegularTemperamentMapping(subgroup,rows);rows[0]![0]=0n;
   expect(map.matrix[0]![0]).toBe(12n);expect(Object.isFrozen(map)&&Object.isFrozen(map.matrix)&&Object.isFrozen(map.matrix[0])&&Object.isFrozen(subgroup.embedding)).toBe(true);
   expect(()=>m.createPrimeTemperamentSubgroup([2n,4n])).toThrow(/prime/);
   expect(()=>m.createTemperamentSubgroup([v(2),v(4)])).toThrow(/dependent/);
   expect(()=>m.createTemperamentSubgroup([v(1)])).toThrow(/dependent/);
   expect(()=>m.createTemperamentSubgroup([m.normalizeIntervalValue(m.makeEdStepExpr(1n,2n,R(2)))])).toThrow(/rational/);
   expect(()=>m.createRegularTemperamentMapping(subgroup,[[1n,2n]])).toThrow(/dimension/);
   expect(()=>m.createRegularTemperamentMapping(subgroup,[[1n,2n,3n],[2n,4n,6n]])).toThrow(/full row rank/);
   expect(()=>m.createRegularTemperamentMapping(subgroup,[[2n**128n,0n,0n]])).toThrow(/size limit/);
   expect(()=>m.mapTemperamentInterval(map,v(7))).toThrow(/outside/);
   expect(()=>m.createTemperamentGeneratorTuning(map,[])).toThrow(/generator count/);
   expect(()=>m.mapSubgroupCoordinates(map,[1n,2n])).toThrow(/dimension/);
   expect(()=>m.temperamentKernelBasis({...map})).toThrow(/validated mapping/);
  });
 });
}

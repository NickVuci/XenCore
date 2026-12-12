import {BigRational} from '../core/bigRational';
import {InvariantViolationError} from '../core/errors';
import {makeRationalExpr} from '../core/types';
import {chargeSymbolicDocumentWork,ExactIntervalValue,intervalValueKey,parseIntervalValueKeys,normalizeIntervalValue,composeIntervalValues,powerIntervalValue} from '../core/intervalValue';
type RtMatrix = bigint[][];
type RtReadonlyMatrix=readonly (readonly bigint[])[];
type RtBudget={work:number};
type RtDiagonal={diagonal:RtMatrix;left:RtMatrix;right:RtMatrix;rightInverse:RtMatrix;rank:number;};
export const TEMPERAMENT_LIMITS=Object.freeze({dimension:16,ambientPrimes:32,inputBits:128,intermediateBits:512,work:200000,members:512});
function rtFail(message: string): never{throw new InvariantViolationError('Temperament: '+message);}
function rtInt(x: bigint,bits: number=TEMPERAMENT_LIMITS.inputBits): bigint{
 if(typeof x!=='bigint'||(x<0n?-x:x).toString(2).length>bits)rtFail('integer size limit exceeded or invalid integer.');
 return x;
}
function rtTick(b: RtBudget,cost: number=1){chargeSymbolicDocumentWork('latticeWork',cost);b.work+=cost;if(b.work>TEMPERAMENT_LIMITS.work)rtFail('integer lattice work limit exceeded.');}
function rtIntermediate(x: bigint,b: RtBudget){rtTick(b);return rtInt(x,TEMPERAMENT_LIMITS.intermediateBits);}
function rtIdentity(n: number): RtMatrix{return Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?1n:0n));}
function rtFreezeMatrix(m: RtReadonlyMatrix){return Object.freeze(m.map(row=>Object.freeze([...row])));}
function rtVector(v: readonly bigint[],n: number): readonly bigint[]{
 if(!Array.isArray(v)||v.length!==n)rtFail('coordinate dimension mismatch.');
 return Object.freeze(Array.from(v,x=>rtInt(x)));
}
function rtMultiply(m: RtReadonlyMatrix,v: readonly bigint[],b: RtBudget): bigint[]{
 return m.map(row=>row.reduce((sum,x,i)=>rtIntermediate(sum+rtIntermediate(x*v[i]!,b),b),0n));
}
function rtDiagonalize(input: RtReadonlyMatrix,n: number,b: RtBudget): RtDiagonal{
 const a=input.map(row=>[...row]),m=a.length,u=rtIdentity(m),v=rtIdentity(n),vi=rtIdentity(n);
 const swapRows=(x: number,y: number)=>{if(x===y)return;rtTick(b,n+m);for(const z of [a,u]){const tmp=z[x]!;z[x]=z[y]!;z[y]=tmp;}};
 const swapCols=(x: number,y: number)=>{if(x===y)return;rtTick(b,m+2*n);for(const z of [a,v])for(const row of z){const tmp=row[x]!;row[x]=row[y]!;row[y]=tmp;}const tmp=vi[x]!;vi[x]=vi[y]!;vi[y]=tmp;};
 const rowAdd=(x: number,y: number,q: bigint)=>{for(const z of [a,u])for(let j=0;j<z[x]!.length;j++)z[x]![j]=rtIntermediate(z[x]![j]!+rtIntermediate(q*z[y]![j]!,b),b);};
 const colAdd=(x: number,y: number,q: bigint)=>{for(const z of [a,v])for(const row of z)row[x]=rtIntermediate(row[x]!+rtIntermediate(q*row[y]!,b),b);
  // V <- V E, therefore V^-1 <- E^-1 V^-1.
  for(let j=0;j<n;j++)vi[y]![j]=rtIntermediate(vi[y]![j]!-rtIntermediate(q*vi[x]![j]!,b),b);
 };
 let k=0;
 for(;k<Math.min(m,n);k++){
  let pivotRow=-1,pivotCol=-1;
  for(let i=k;i<m&&pivotRow<0;i++)for(let j=k;j<n;j++){rtTick(b);if(a[i]![j]!==0n){pivotRow=i;pivotCol=j;break;}}
  if(pivotRow<0)break;
  swapRows(k,pivotRow);swapCols(k,pivotCol);
  // Euclidean reduction. Whenever a nonzero remainder occurs the pivot's
  // absolute magnitude strictly decreases; swaps can reintroduce entries.
  // eslint-disable-next-line no-constant-condition -- breaks once row k and column k are cleared (bounded by rtTick)
  while(true){
   rtTick(b);let restart=false;
   for(let i=k+1;i<m;i++)if(a[i]![k]!==0n){
    rowAdd(i,k,-(a[i]![k]!/a[k]![k]!));
    if(a[i]![k]!==0n){swapRows(i,k);restart=true;break;}
   }
   if(restart)continue;
   for(let j=k+1;j<n;j++)if(a[k]![j]!==0n){
    colAdd(j,k,-(a[k]![j]!/a[k]![k]!));
    if(a[k]![j]!==0n){swapCols(j,k);restart=true;break;}
   }
   if(!restart)break;
  }
  if(a[k]![k]!<0n){for(const z of [a,u])for(let j=0;j<z[k]!.length;j++)z[k]![j]=rtIntermediate(-z[k]![j]!,b);}
 }
 return {diagonal:a,left:u,right:v,rightInverse:vi,rank:k};
}
function rtSolve(d: RtDiagonal,target: readonly bigint[],b: RtBudget): readonly bigint[]|null{
 const y=rtMultiply(d.left,target,b),z=Array<bigint>(d.right.length).fill(0n);
 for(let i=0;i<y.length;i++){
  if(i>=d.rank){if(y[i]!==0n)return null;}
  else{const p=d.diagonal[i]![i]!;if(y[i]!%p!==0n)return null;z[i]=y[i]!/p;}
 }
 return Object.freeze(rtMultiply(d.right,z,b).map(x=>rtInt(x)));
}
function rtIndex(d: RtDiagonal,b: RtBudget): bigint{
 let result=1n;for(let i=0;i<d.rank;i++)result=rtIntermediate(result*d.diagonal[i]![i]!,b);return result;
}
export interface TemperamentSubgroup { readonly basis:readonly ExactIntervalValue[];readonly primes:readonly bigint[];readonly embedding:RtReadonlyMatrix;readonly dimension:number; }
export interface RegularTemperamentMapping { readonly subgroup:TemperamentSubgroup;readonly matrix:RtReadonlyMatrix;readonly rank:number;readonly nullity:number;readonly imageIndex:bigint;readonly primitive:boolean; }
export interface TemperamentGeneratorTuning { readonly mapping:RegularTemperamentMapping;readonly generators:readonly ExactIntervalValue[]; }
export interface TemperedInterval { readonly mapping:RegularTemperamentMapping;readonly source:ExactIntervalValue;readonly subgroupCoordinates:readonly bigint[];readonly generatorCoordinates:readonly bigint[]; }
export interface RealizedTemperedInterval extends TemperedInterval {readonly tuning:TemperamentGeneratorTuning;readonly interval:ExactIntervalValue;}
export interface TemperamentKernelValidation {readonly complete:boolean;readonly rank:number;readonly index:bigint|null;}
const rtSubgroups=new WeakMap<TemperamentSubgroup,RtDiagonal>(),rtMappings=new WeakMap<RegularTemperamentMapping,RtDiagonal>(),rtTunings=new WeakSet<TemperamentGeneratorTuning>();
function rtSubgroupData(s: TemperamentSubgroup){const d=rtSubgroups.get(s);if(!d)rtFail('expected validated subgroup.');return d;}
function rtMappingData(m: RegularTemperamentMapping){const d=rtMappings.get(m);if(!d)rtFail('expected validated mapping.');return d;}
function rtMonzo(value: ExactIntervalValue,primes: readonly bigint[]): readonly bigint[]|null{
 intervalValueKey(value);
 const out=Array<bigint>(primes.length).fill(0n);
 for(const t of value.terms){
  if(t.exponent.den!==1n)return null;
  const i=primes.indexOf(t.prime);if(i<0)return null;
  out[i]=rtInt(t.exponent.num);
 }
 return out;
}
export function createTemperamentSubgroup(basis: readonly ExactIntervalValue[]): TemperamentSubgroup{
 if(!Array.isArray(basis)||!basis.length||basis.length>TEMPERAMENT_LIMITS.dimension)rtFail('subgroup dimension limit or empty basis.');
 const values=Array.from(basis,(v: ExactIntervalValue)=>{intervalValueKey(v);if(v.terms.some(t=>t.exponent.den!==1n))rtFail('subgroup basis must be rational JI intervals.');return v;});
 const primes=Array.from(new Set(values.flatMap(v=>v.terms.map(t=>t.prime)))).sort((a,b)=>a<b?-1:a>b?1:0);
 if(primes.length>TEMPERAMENT_LIMITS.ambientPrimes)rtFail('ambient prime dimension limit exceeded.');
 const cols=values.map(v=>rtMonzo(v,primes)!),embedding=primes.map((_,i)=>cols.map(c=>c[i]!));
 const d=rtDiagonalize(embedding,values.length,{work:0});
 if(d.rank!==values.length)rtFail('subgroup basis is multiplicatively dependent.');
 const s=Object.freeze({basis:Object.freeze(values),primes:Object.freeze(primes),embedding:rtFreezeMatrix(embedding),dimension:values.length});
 rtSubgroups.set(s,d);return s;
}
export function createPrimeTemperamentSubgroup(primes: readonly bigint[]): TemperamentSubgroup{
 if(!Array.isArray(primes)||!primes.length||primes.length>TEMPERAMENT_LIMITS.dimension)rtFail('prime basis dimension limit.');
 let previous=1n;
 const keys=Array.from(primes,p=>{rtInt(p);if(p<=previous)rtFail('prime basis must be strictly ascending.');previous=p;return p+':1/1';});
 // Reuse bounded exact prime proofs rather than unbounded factoring.
 return createTemperamentSubgroup(parseIntervalValueKeys(keys));
}
export function subgroupCoordinates(s: TemperamentSubgroup,value: ExactIntervalValue): readonly bigint[]|null{
 const d=rtSubgroupData(s),v=rtMonzo(value,s.primes);
 return v===null?null:rtSolve(d,v,{work:0});
}
function rtCompose(basis: readonly ExactIntervalValue[],coordinates: readonly bigint[]): ExactIntervalValue{
 let out=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
 for(let i=0;i<basis.length;i++)out=composeIntervalValues(out,powerIntervalValue(basis[i]!,BigRational.from(coordinates[i]!)));
 return out;
}
export function intervalFromSubgroupCoordinates(s: TemperamentSubgroup,coordinates: readonly bigint[]): ExactIntervalValue{
 rtSubgroupData(s);return rtCompose(s.basis,rtVector(coordinates,s.dimension));
}
export function createRegularTemperamentMapping(subgroup: TemperamentSubgroup,matrix: RtReadonlyMatrix): RegularTemperamentMapping{
 rtSubgroupData(subgroup);
 if(!Array.isArray(matrix)||!matrix.length||matrix.length>subgroup.dimension)rtFail('mapping row count outside subgroup dimension.');
 const rows=Array.from(matrix,(row: readonly bigint[])=>rtVector(row,subgroup.dimension));
 const budget={work:0},d=rtDiagonalize(rows,subgroup.dimension,budget);
 if(d.rank!==rows.length)rtFail('mapping must have full row rank.');
 const imageIndex=rtIndex(d,budget);
 // Nonprimitive map is retained as explicit coordinates in a containing
 // lattice, not mislabeled as a basis of the image or silently defactored.
 const result=Object.freeze({subgroup,matrix:Object.freeze(rows),rank:d.rank,nullity:subgroup.dimension-d.rank,imageIndex,primitive:imageIndex===1n});
 rtMappings.set(result,d);return result;
}
export function mapSubgroupCoordinates(mapping: RegularTemperamentMapping,coordinates: readonly bigint[]): readonly bigint[]{
 rtMappingData(mapping);return Object.freeze(rtMultiply(mapping.matrix,rtVector(coordinates,mapping.subgroup.dimension),{work:0}).map(x=>rtInt(x)));
}
export function mapTemperamentInterval(mapping: RegularTemperamentMapping,source: ExactIntervalValue): TemperedInterval{
 rtMappingData(mapping);const coordinates=subgroupCoordinates(mapping.subgroup,source);
 if(coordinates===null)rtFail('interval outside integer JI subgroup.');
 return Object.freeze({mapping,source,subgroupCoordinates:coordinates,generatorCoordinates:mapSubgroupCoordinates(mapping,coordinates)});
}
export function temperamentKernelBasis(mapping: RegularTemperamentMapping): RtReadonlyMatrix{
 const d=rtMappingData(mapping);
 // D=U M V, so the final n-r columns of unimodular V generate the full
 // integer kernel, not merely independent rational nullspace directions.
 return rtFreezeMatrix(Array.from({length:mapping.nullity},(_,i)=>d.right.map(row=>rtInt(row[i+mapping.rank]!))));
}
export function isTemperedComma(mapping: RegularTemperamentMapping,interval: ExactIntervalValue): boolean{
 return mapTemperamentInterval(mapping,interval).generatorCoordinates.every(x=>x===0n);
}
export function validateTemperamentKernelBasis(mapping: RegularTemperamentMapping,commas: RtReadonlyMatrix): TemperamentKernelValidation{
 const d=rtMappingData(mapping);
 if(!Array.isArray(commas)||commas.length>mapping.nullity)rtFail('comma basis count exceeds nullity.');
 const b={work:0};
 const cols=Array.from(commas,(row: readonly bigint[])=>{
  const v=rtVector(row,mapping.subgroup.dimension),z=rtMultiply(d.rightInverse,v,b);
  if(z.slice(0,mapping.rank).some(x=>x!==0n))rtFail('comma is not in mapping kernel.');
  return z.slice(mapping.rank);
 });
 const k=rtDiagonalize(Array.from({length:mapping.nullity},(_,i)=>cols.map(c=>c[i]!)),cols.length,b);
 if(k.rank!==cols.length)rtFail('comma list is linearly dependent.');
 const index=k.rank===mapping.nullity?rtIndex(k,b):null;
 return Object.freeze({complete:index===1n,rank:k.rank,index});
}
export function createTemperamentGeneratorTuning(mapping: RegularTemperamentMapping,generators: readonly ExactIntervalValue[]): TemperamentGeneratorTuning{
 rtMappingData(mapping);
 if(!Array.isArray(generators)||generators.length!==mapping.rank)rtFail('generator count must equal mapping rank.');
 let terms=0;
 const g=Array.from(generators,(v: ExactIntervalValue)=>{intervalValueKey(v);if((terms+=v.terms.length)>4096)rtFail('aggregate generator term limit exceeded.');return v;});
 const t=Object.freeze({mapping,generators:Object.freeze(g)});rtTunings.add(t);return t;
}
export function realizeTemperamentCoordinates(tuning: TemperamentGeneratorTuning,coordinates: readonly bigint[]): ExactIntervalValue{
 if(!rtTunings.has(tuning))rtFail('expected validated generator tuning.');
 return rtCompose(tuning.generators,rtVector(coordinates,tuning.mapping.rank));
}
export function realizeTemperamentInterval(tuning: TemperamentGeneratorTuning,source: ExactIntervalValue): RealizedTemperedInterval{
 if(!rtTunings.has(tuning))rtFail('expected validated generator tuning.');
 const mapped=mapTemperamentInterval(tuning.mapping,source);
 return Object.freeze({...mapped,tuning,interval:realizeTemperamentCoordinates(tuning,mapped.generatorCoordinates)});
}

// Index of the supplied comma lattice inside its saturation. Redundant
// generators are allowed. Rank zero has index one in the trivial lattice.
export function commaLatticeInfo(subgroup:TemperamentSubgroup,rows:RtReadonlyMatrix){
 rtSubgroupData(subgroup)
 if(rows.length>64)rtFail('comma list limit exceeded.')
 const budget={work:0},d=rtDiagonalize(Array.from(rows,row=>rtVector(row,subgroup.dimension)),subgroup.dimension,budget)
 const index=rtIndex(d,budget)
 return Object.freeze({rank:d.rank,index,saturated:index===1n})
}

// For M' = U M, generators transform by U^-T. Preserve the original image index.
export function changeGeneratorBasis(t:TemperamentGeneratorTuning,transform:RtReadonlyMatrix){
 if(!rtTunings.has(t)||transform.length!==t.mapping.rank)rtFail('invalid generator basis.')
 const n=t.mapping.rank,b={work:0},rows=Array.from(transform,r=>rtVector(r,n))
 const d=rtDiagonalize(rows,n,b)
 if(d.rank!==n||rtIndex(d,b)!==1n)rtFail('generator basis must be unimodular.')
 const matrix=rows.map(r=>t.mapping.matrix[0]!.map((_,i)=>rtMultiply([r],t.mapping.matrix.map(row=>row[i]!),b)[0]!))
 const generators=rtIdentity(n).map(col=>rtCompose(t.generators,rtSolve(d,col,b)!))
 return createTemperamentGeneratorTuning(createRegularTemperamentMapping(t.mapping.subgroup,matrix),generators)
}

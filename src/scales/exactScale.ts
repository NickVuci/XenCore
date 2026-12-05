import {BigRational} from '../core/bigRational';
import {InvariantViolationError} from '../core/errors';
import {makeRationalExpr} from '../core/types';
import {ExactIntervalValue,normalizeIntervalValue,intervalValueKey,compareIntervalValues,composeIntervalValues,divideIntervalValues,powerIntervalValue} from '../core/intervalValue';
import {TuningReference,isTuningReference,reduceIntervalValueToPeriod} from '../tuning/reference';
import {TemperamentGeneratorTuning,RealizedTemperedInterval,realizeTemperamentInterval} from '../temperament/mapping';
// Exact scale geometry distinct from source identities and sounded events.
export type ScaleProvenance =
 | {readonly kind:'interval';readonly id:string;readonly source:ExactIntervalValue;readonly periodIndex:bigint}
 | {readonly kind:'tuning';readonly id:string;readonly source:ExactIntervalValue;readonly periodIndex:bigint;readonly tuning:TuningReference;readonly memberId:string}
 | {readonly kind:'generator';readonly id:string;readonly source:ExactIntervalValue;readonly periodIndex:bigint;readonly generator:ExactIntervalValue;readonly seed:ExactIntervalValue;readonly exponent:bigint}
 | {readonly kind:'temperament';readonly id:string;readonly source:ExactIntervalValue;readonly periodIndex:bigint;readonly realization:RealizedTemperedInterval};
export interface ExactScaleDegree {readonly id:string;readonly interval:ExactIntervalValue;readonly provenance:readonly ScaleProvenance[];}
export interface ExactScale {readonly id:string;readonly period:ExactIntervalValue|null;readonly origin:ExactIntervalValue;readonly degrees:readonly ExactScaleDegree[];}
export interface ExactScaleMode {readonly scale:ExactScale;readonly rootDegreeId:string;readonly origin:ExactIntervalValue;readonly degrees:readonly ExactScaleDegree[];}
export interface ExactScaleSpec {readonly id:string;readonly period:ExactIntervalValue|null;readonly members:readonly {readonly id:string;readonly interval:ExactIntervalValue}[];}
export interface GeneratorScaleSpec {readonly id:string;readonly period:ExactIntervalValue|null;readonly generator:ExactIntervalValue;readonly seed?:ExactIntervalValue;readonly start:bigint;readonly count:number;}
export interface TemperamentScaleSpec {readonly id:string;readonly period:ExactIntervalValue|null;readonly tuning:TemperamentGeneratorTuning;readonly members:readonly {readonly id:string;readonly interval:ExactIntervalValue}[];}
export interface SymbolicScaleStep {readonly fromDegreeId:string;readonly toDegreeId:string;readonly interval:ExactIntervalValue;readonly wrap:boolean;}
type ScInput={interval:ExactIntervalValue;provenance:ScaleProvenance};
export const EXACT_SCALE_LIMITS=Object.freeze({members:512,terms:4096,comparisons:8192,chainIndex:1000000});
const scKnown=new WeakSet<ExactScale>(),scModes=new WeakSet<ExactScaleMode>();
const scOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function scFail(message: string): never{throw new InvariantViolationError('Exact scale: '+message);}
function scId(id: unknown): string{if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))scFail('invalid identity.');return id;}
function scCheck(scale: ExactScale){if(!scKnown.has(scale))scFail('expected validated scale.');return scale;}
function scPeriod(period: ExactIntervalValue|null){if(period!==null&&compareIntervalValues(period,scOne)<=0)scFail('period must exceed unison.');return period;}
function scCount(xs: readonly unknown[]){if(!Array.isArray(xs)||!xs.length||xs.length>EXACT_SCALE_LIMITS.members)scFail('member count limit or empty scale.');}
function scRecord(obj: unknown,fields: readonly string[],optional: readonly string[]=[]){if(!obj||typeof obj!=='object'||Array.isArray(obj)||fields.some(k=>!Object.prototype.hasOwnProperty.call(obj,k))||Object.keys(obj).some(k=>!fields.includes(k)&&!optional.includes(k)))scFail('invalid specification fields.');}
function scReduce(value: ExactIntervalValue,period: ExactIntervalValue|null){
 intervalValueKey(value);return period===null?{index:0n,remainder:value}:reduceIntervalValueToPeriod(value,period);
}
function scSort(degrees: ExactScaleDegree[]){
 let comparisons=0;return degrees.sort((a,b)=>{if(++comparisons>EXACT_SCALE_LIMITS.comparisons)scFail('comparison work limit exceeded.');return compareIntervalValues(a.interval,b.interval)||(a.id<b.id?-1:a.id>b.id?1:0);});
}
function scStore(id: string,period: ExactIntervalValue|null,origin: ExactIntervalValue,degrees: readonly ExactScaleDegree[]): ExactScale{
 intervalValueKey(origin);let terms=origin.terms.length+(period?.terms.length??0);
 for(const d of degrees){terms+=d.interval.terms.length;for(const p of d.provenance){terms+=p.source.terms.length;if(p.kind==='generator')terms+=p.generator.terms.length+p.seed.terms.length;if(p.kind==='temperament')terms+=p.realization.interval.terms.length;}if(terms>EXACT_SCALE_LIMITS.terms)scFail('aggregate term limit exceeded.');}
 const result=Object.freeze({id,period,origin,degrees:Object.freeze([...degrees])});scKnown.add(result);return result;
}
function scBuild(id: string,period: ExactIntervalValue|null,rows: readonly ScInput[]): ExactScale{
 scId(id);scPeriod(period);scCount(rows);
 const ids=new Set<string>(),groups=new Map<string,{interval:ExactIntervalValue;provenance:ScaleProvenance[]}>();
 for(const row of rows){
  const p=row.provenance;scId(p.id);if(ids.has(p.id))scFail('duplicate source identity.');ids.add(p.id);
  const key=intervalValueKey(row.interval),g=groups.get(key);
  if(g)g.provenance.push(Object.freeze(p));else groups.set(key,{interval:row.interval,provenance:[Object.freeze(p)]});
 }
 const degrees=Array.from(groups.values(),g=>{
  g.provenance.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  return Object.freeze({id:g.provenance[0]!.id,interval:g.interval,provenance:Object.freeze(g.provenance)});
 });
 return scStore(id,period,scOne,scSort(degrees));
}
export function createExactScale(spec: ExactScaleSpec): ExactScale{
 scRecord(spec,['id','period','members']);scId(spec.id);scPeriod(spec.period);scCount(spec.members);
 return scBuild(spec.id,spec.period,Array.from(spec.members,(m: ExactScaleSpec['members'][number])=>{
  scRecord(m,['id','interval']);scId(m.id);const r=scReduce(m.interval,spec.period);
  return {interval:r.remainder,provenance:{kind:'interval',id:m.id,source:m.interval,periodIndex:r.index}};
 }));
}
export function createScaleFromTuning(id: string,tuning: TuningReference,memberIds: readonly string[]): ExactScale{
 scId(id);if(!isTuningReference(tuning))scFail('expected validated tuning reference.');
 scCount(memberIds);
 return scBuild(id,tuning.period,Array.from(memberIds,memberId=>{
  const m=tuning.members.find(x=>x.id===memberId);if(!m)scFail('unknown tuning member.');
  return {interval:m.interval,provenance:{kind:'tuning',id:m.id,source:m.interval,periodIndex:0n,tuning,memberId:m.id}};
 }));
}
function scChainIndex(i: bigint){const max=BigInt(EXACT_SCALE_LIMITS.chainIndex);if(typeof i!=='bigint'||i < -max||i>max)scFail('generator index limit exceeded.');return i;}
export function createGeneratorScale(spec: GeneratorScaleSpec): ExactScale{
 scRecord(spec,['id','period','generator','start','count'],['seed']);scId(spec.id);scPeriod(spec.period);intervalValueKey(spec.generator);
 const seed=spec.seed??scOne;intervalValueKey(seed);scChainIndex(spec.start);
 if(!Number.isSafeInteger(spec.count)||spec.count<1||spec.count>EXACT_SCALE_LIMITS.members)scFail('generator count limit exceeded.');
 scChainIndex(spec.start+BigInt(spec.count-1));
 return scBuild(spec.id,spec.period,Array.from({length:spec.count},(_,i)=>{
  const exponent=spec.start+BigInt(i),source=composeIntervalValues(seed,powerIntervalValue(spec.generator,BigRational.from(exponent))),r=scReduce(source,spec.period);
  return {interval:r.remainder,provenance:{kind:'generator',id:exponent<0n?'g-neg-'+(-exponent):'g-'+exponent,source,periodIndex:r.index,generator:spec.generator,seed,exponent}};
 }));
}
export function createScaleFromTemperament(spec: TemperamentScaleSpec): ExactScale{
 scRecord(spec,['id','period','tuning','members']);scId(spec.id);scPeriod(spec.period);scCount(spec.members);
 return scBuild(spec.id,spec.period,Array.from(spec.members,(m: TemperamentScaleSpec['members'][number])=>{
  scRecord(m,['id','interval']);scId(m.id);
  const realization=realizeTemperamentInterval(spec.tuning,m.interval),r=scReduce(realization.interval,spec.period);
  return {interval:r.remainder,provenance:{kind:'temperament',id:m.id,source:m.interval,periodIndex:r.index,realization}};
 }));
}
// Transposition moves the base origin, never rewrites degree provenance.
export function transposeExactScale(scale: ExactScale,interval: ExactIntervalValue): ExactScale{
 scCheck(scale);return scStore(scale.id,scale.period,composeIntervalValues(scale.origin,interval),scale.degrees);
}
export function exactScaleDegreeValue(scale: ExactScale,degreeId: string): ExactIntervalValue{
 scCheck(scale);const d=scale.degrees.find(x=>x.id===degreeId);if(!d)scFail('unknown scale degree.');
 return composeIntervalValues(scale.origin,d.interval);
}
// Mode is a view over the immutable base. For periodic scales its root
// is unison and earlier degrees wrap by exactly one period. Finite modes
// simply re-root without wrapping, retaining below-root degrees.
export function createExactScaleMode(scale: ExactScale,rootDegreeId: string): ExactScaleMode{
 scCheck(scale);const root=scale.degrees.findIndex(d=>d.id===rootDegreeId);if(root<0)scFail('unknown scale degree.');
 const base=scale.degrees[root]!,origin=composeIntervalValues(scale.origin,base.interval);
 const ordered=scale.period===null?scale.degrees:[...scale.degrees.slice(root),...scale.degrees.slice(0,root)];
 let terms=origin.terms.length;
 const degrees=ordered.map((d,i)=>{
  let relative=divideIntervalValues(d.interval,base.interval);
  if(scale.period!==null&&i>=scale.degrees.length-root)relative=composeIntervalValues(relative,scale.period);
  if((terms+=relative.terms.length)>EXACT_SCALE_LIMITS.terms)scFail('mode term limit exceeded.');
  return Object.freeze({...d,interval:relative});
 });
 const result=Object.freeze({scale,rootDegreeId:base.id,origin,degrees:Object.freeze(degrees)});scModes.add(result);return result;
}
export function rotateExactScaleMode(mode: ExactScaleMode,offset: number): ExactScaleMode{
 if(!scModes.has(mode))scFail('expected validated mode.');
 if(mode.scale.period===null)scFail('finite scale has no cyclic rotation.');
 if(!Number.isSafeInteger(offset)||Math.abs(offset)>EXACT_SCALE_LIMITS.chainIndex)scFail('rotation offset limit exceeded.');
 const n=mode.scale.degrees.length,i=mode.scale.degrees.findIndex(d=>d.id===mode.rootDegreeId),next=((i+offset)%n+n)%n;
 return createExactScaleMode(mode.scale,mode.scale.degrees[next]!.id);
}
export function transposeExactScaleMode(mode: ExactScaleMode,interval: ExactIntervalValue): ExactScaleMode{
 if(!scModes.has(mode))scFail('expected validated mode.');
 return createExactScaleMode(transposeExactScale(mode.scale,interval),mode.rootDegreeId);
}
// Exact cyclic/finite successive steps, no artificial unison. The wrap
// interval is P*first/last (also P for a one-degree periodic scale).
export function exactScaleSteps(input: ExactScale|ExactScaleMode): readonly SymbolicScaleStep[]{
 const mode=scModes.has(input as ExactScaleMode),scale=mode?(input as ExactScaleMode).scale:scCheck(input as ExactScale);
 const degrees=input.degrees,steps: SymbolicScaleStep[]=[];let terms=0;
 for(let i=0;i<degrees.length;i++){
  const wrap=i===degrees.length-1;if(wrap&&scale.period===null)break;
  const from=degrees[i]!,to=degrees[(i+1)%degrees.length]!;
  let interval=divideIntervalValues(to.interval,from.interval);
  if(wrap)interval=composeIntervalValues(interval,scale.period!);
  if((terms+=interval.terms.length)>EXACT_SCALE_LIMITS.terms)scFail('step term limit exceeded.');
  steps.push(Object.freeze({fromDegreeId:from.id,toDegreeId:to.id,interval,wrap}));
 }
 return Object.freeze(steps);
}

export function exactScalePeriod(input:ExactScale|ExactScaleMode):ExactIntervalValue|null{return scModes.has(input as ExactScaleMode)?(input as ExactScaleMode).scale.period:scCheck(input as ExactScale).period;}

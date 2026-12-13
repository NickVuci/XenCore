import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { makeRationalExpr } from '../core/types';
import { ExactIntervalValue, INTERVAL_VALUE_LIMITS, normalizeIntervalValue, normalizeIntervalValues, intervalValueToRational, compareIntervalValues, equalIntervalValues, powerIntervalValue, invertIntervalValue, divideIntervalValues, composeIntervalValues, evaluateIntervalValueCents } from '../core/intervalValue';
import { TuningReference, TUNING_REFERENCE_LIMITS, createTuningReference } from '../tuning/reference';
// Equal division in three coordinate systems. Direction is relative to
// the starting reference frequency, not the sorted inventory order.
export type IntervalDivisionFamily='ED'|'OD'|'UD';
export type IntervalDivisionDirection='ascending'|'descending';
export type IntervalDivisionRepetition='finite'|'periodic';
export interface IntervalDivisionSpec { readonly family:IntervalDivisionFamily; readonly span:ExactIntervalValue; readonly divisions:number; readonly direction:IntervalDivisionDirection; }
export interface IntervalDivisionPoint { readonly index:number; readonly coordinate:BigRational; readonly interval:ExactIntervalValue; }
export interface IntervalDivisionTuningSpec { readonly id:string; readonly rootHz:number; readonly division:IntervalDivisionSpec; readonly repetition:IntervalDivisionRepetition; }
export interface RationalDivisionTuningSpec { readonly id:string; readonly rootHz:number; readonly span:BigRational; readonly divisions:number; readonly direction:IntervalDivisionDirection; readonly repetition:IntervalDivisionRepetition; }
const dvOne=BigRational.from(1n),dvZero=BigRational.from(0n);
const dvUnison=normalizeIntervalValue(makeRationalExpr(dvOne));
export const INTERVAL_DIVISION_LIMITS=Object.freeze({divisions:TUNING_REFERENCE_LIMITS.members,coordinateBits:INTERVAL_VALUE_LIMITS.exponentBits,ratioBits:INTERVAL_VALUE_LIMITS.inputBits});
function dvFail(message: string): never{throw new InvariantViolationError('Interval division: '+message);}
function dvRecord(obj: unknown,fields: readonly string[]){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(obj,k)))dvFail('invalid specification fields.');
}
function dvRat(r: BigRational,bits: number): BigRational{
 if(!(r instanceof BigRational)||typeof r.num!=='bigint'||typeof r.den!=='bigint'||r.den<=0n||(r.num<0n?-r.num:r.num).toString(2).length>bits||r.den.toString(2).length>bits)dvFail('rational size limit or invalid rational.');
 return r;
}
function dvCoordinate(t: BigRational){
 dvRat(t,INTERVAL_DIVISION_LIMITS.coordinateBits);
 if(t.cmp(dvZero)<0||t.cmp(dvOne)>0)dvFail('coordinate outside closed division span.');
 return t;
}
function dvEnd(s: IntervalDivisionSpec){return s.direction==='ascending'?s.span:invertIntervalValue(s.span);}
function dvRationalEnd(s: IntervalDivisionSpec){
 // Reject irrational additive spans explicitly instead of approximating.
 const r=dvRat(intervalValueToRational(s.span),INTERVAL_DIVISION_LIMITS.ratioBits);
 return s.direction==='ascending'?r:r.inv();
}
export function createIntervalDivision(spec: IntervalDivisionSpec): IntervalDivisionSpec{
 dvRecord(spec,['family','span','divisions','direction']);
 if(spec.family!=='ED'&&spec.family!=='OD'&&spec.family!=='UD')dvFail('unsupported family.');
 if(spec.direction!=='ascending'&&spec.direction!=='descending')dvFail('invalid direction.');
 if(!Number.isSafeInteger(spec.divisions)||spec.divisions<1||spec.divisions>INTERVAL_DIVISION_LIMITS.divisions)dvFail('division count limit exceeded.');
 if(compareIntervalValues(spec.span,dvUnison)<=0)dvFail('span must exceed unison.');
 if(spec.family!=='ED')dvRationalEnd(spec);
 return Object.freeze({family:spec.family,span:spec.span,divisions:spec.divisions,direction:spec.direction});
}
function dvRatioAt(family: 'OD'|'UD',end: BigRational,t: BigRational){
 const r=family==='OD'?dvOne.add(t.mul(end.sub(dvOne))):dvOne.add(t.mul(end.inv().sub(dvOne))).inv();
 return dvRat(r,INTERVAL_DIVISION_LIMITS.ratioBits);
}
function dvAt(s: IntervalDivisionSpec,t: BigRational){
 if(s.family==='ED')return powerIntervalValue(dvEnd(s),t);
 return normalizeIntervalValue(makeRationalExpr(dvRatioAt(s.family,dvRationalEnd(s),t)));
}
export function intervalAtDivisionCoordinate(spec: IntervalDivisionSpec,coordinate: BigRational): ExactIntervalValue{
 return dvAt(createIntervalDivision(spec),dvCoordinate(coordinate));
}
// Points include both endpoints; array is traversal order, never pitch sorted.
export function buildIntervalDivisionPoints(spec: IntervalDivisionSpec): readonly IntervalDivisionPoint[]{
 const s=createIntervalDivision(spec),coordinates=Array.from({length:s.divisions+1},(_,k)=>BigRational.from(BigInt(k),BigInt(s.divisions)));
 let values: readonly ExactIntervalValue[];
 if(s.family==='ED'){
  const end=dvEnd(s);
  if(end.terms.length*coordinates.length>4096)dvFail('aggregate term limit exceeded.');
  values=coordinates.map(t=>powerIntervalValue(end,t));
 }else{
  const end=dvRationalEnd(s),family=s.family;
  // One proof budget for the whole rational progression, including endpoints.
  values=normalizeIntervalValues(coordinates.map(t=>makeRationalExpr(dvRatioAt(family,end,t))));
 }
 return Object.freeze(coordinates.map((coordinate,index)=>{Object.freeze(coordinate);return Object.freeze({index,coordinate,interval:values[index]!});}));
}
function dvInSpan(s: IntervalDivisionSpec,value: ExactIntervalValue){
 const end=dvEnd(s),ascending=s.direction==='ascending';
 if(compareIntervalValues(value,ascending?dvUnison:end)<0||compareIntervalValues(value,ascending?end:dvUnison)>0)dvFail('interval outside closed division span.');
}
function dvExactCoordinate(s: IntervalDivisionSpec,value: ExactIntervalValue): BigRational|null{
 dvInSpan(s,value);
 if(s.family==='ED'){
  if(value.terms.length===0)return BigRational.from(0n);
  const end=dvEnd(s);
  if(value.terms.length!==end.terms.length)return null;
  const first=value.terms[0]!,p=end.terms[0]!;
  if(first.prime!==p.prime)return null;
  const t=first.exponent.div(p.exponent);
  for(let i=0;i<end.terms.length;i++){
   const a=value.terms[i]!,b=end.terms[i]!;
   if(a.prime!==b.prime||!a.exponent.eq(b.exponent.mul(t)))return null;
  }
  return dvCoordinate(t);
 }
 // For rational endpoints the additive inverse coordinate is rational iff
 // the input ratio is rational. Distinguish unsupported from out-of-domain.
 if(value.terms.some(t=>t.exponent.den!==1n))return null;
 const r=dvRat(intervalValueToRational(value),INTERVAL_DIVISION_LIMITS.ratioBits),end=dvRationalEnd(s);
 return dvCoordinate(s.family==='OD'?r.sub(dvOne).div(end.sub(dvOne)):r.inv().sub(dvOne).div(end.inv().sub(dvOne)));
}
export function exactDivisionCoordinate(spec: IntervalDivisionSpec,value: ExactIntervalValue): BigRational|null{
 const t=dvExactCoordinate(createIntervalDivision(spec),value);
 if(t!==null)Object.freeze(t);
 return t;
}
// Explicit approximate inverse, independent of exact identity. Cents used
// for logarithmic positions; expm1 avoids subtracting two near-unison ratios.
export function approximateDivisionCoordinate(spec: IntervalDivisionSpec,value: ExactIntervalValue): number{
 const s=createIntervalDivision(spec);dvInSpan(s,value);
 if(equalIntervalValues(value,dvUnison))return 0;
 if(equalIntervalValues(value,dvEnd(s)))return 1;
 const a=evaluateIntervalValueCents(value)/1200*Math.LN2,b=evaluateIntervalValueCents(dvEnd(s))/1200*Math.LN2;
 const t=s.family==='ED'?a/b:s.family==='OD'?Math.expm1(a)/Math.expm1(b):Math.expm1(-a)/Math.expm1(-b);
 if(!Number.isFinite(t)||!(t>0&&t<1))dvFail('numerical coordinate outside interior precision.');
 return t;
}
// Preserve traversal coordinate, not degree index, frequency or pitch.
// Null means no rational coordinate in the supported exact algebra.
export function mapIntervalDivisionCoordinate(source: IntervalDivisionSpec,target: IntervalDivisionSpec,value: ExactIntervalValue): ExactIntervalValue|null{
 const a=createIntervalDivision(source),b=createIntervalDivision(target),t=dvExactCoordinate(a,value);
 return t===null?null:dvAt(b,t);
}
export function dualIntervalDivision(spec: IntervalDivisionSpec): IntervalDivisionSpec{
 const s=createIntervalDivision(spec);
 return createIntervalDivision({...s,family:s.family==='OD'?'UD':s.family==='UD'?'OD':'ED'});
}
export function reflectIntervalDivisionValue(spec: IntervalDivisionSpec,value: ExactIntervalValue): ExactIntervalValue{
 const s=createIntervalDivision(spec);dvInSpan(s,value);return divideIntervalValues(dvEnd(s),value);
}
export function refineIntervalDivision(spec: IntervalDivisionSpec,factor: number): IntervalDivisionSpec{
 const s=createIntervalDivision(spec);
 if(!Number.isSafeInteger(factor)||factor<1||factor>Math.floor(INTERVAL_DIVISION_LIMITS.divisions/s.divisions))dvFail('refinement count limit exceeded.');
 return createIntervalDivision({...s,divisions:s.divisions*factor});
}
export function createIntervalDivisionTuning(spec: IntervalDivisionTuningSpec): TuningReference{
 dvRecord(spec,['id','rootHz','division','repetition']);
 if(spec.repetition!=='finite'&&spec.repetition!=='periodic')dvFail('invalid repetition policy.');
 const s=createIntervalDivision(spec.division),periodic=spec.repetition==='periodic';
 if(!periodic&&s.divisions+1>TUNING_REFERENCE_LIMITS.members)dvFail('finite member count limit exceeded.');
 const points=buildIntervalDivisionPoints(s);
 // Finite keeps the actual signed interval from starting Hz; periodic
 // inventory uses [1,P), with descending interior representatives lifted
 // by one P. Step ID is traversal index, not acoustic sorted index.
 const members=(periodic?points.slice(0,-1):points).map(p=>({
  id:'step-'+p.index,interval:periodic&&s.direction==='descending'&&p.index!==0?composeIntervalValues(p.interval,s.span):p.interval
 }));
 const tuning=createTuningReference({id:spec.id,rootHz:spec.rootHz,period:periodic?s.span:null,members});
 divisionsByTuning.set(tuning,Object.freeze({division:s,repetition:spec.repetition}));return tuning;
}
function dvRationalTuning(spec: RationalDivisionTuningSpec,family: 'OD'|'UD'): TuningReference{
 dvRecord(spec,['id','rootHz','span','divisions','direction','repetition']);
 const span=normalizeIntervalValue(makeRationalExpr(dvRat(spec.span,INTERVAL_DIVISION_LIMITS.ratioBits)));
 return createIntervalDivisionTuning({id:spec.id,rootHz:spec.rootHz,repetition:spec.repetition,division:{family,span,divisions:spec.divisions,direction:spec.direction}});
}
export function createOtonalDivisionTuning(spec: RationalDivisionTuningSpec): TuningReference{return dvRationalTuning(spec,'OD');}
export function createUtonalDivisionTuning(spec: RationalDivisionTuningSpec): TuningReference{return dvRationalTuning(spec,'UD');}

// A project retains the exact recipe in addition to its audible inventory.
const divisionsByTuning=new WeakMap<TuningReference,Readonly<Pick<IntervalDivisionTuningSpec,'division'|'repetition'>>>()
export function divisionConstruction(tuning:TuningReference){return divisionsByTuning.get(tuning)}

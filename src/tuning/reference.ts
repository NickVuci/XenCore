import { BigRational } from '../core/bigRational';
import { InvariantViolationError } from '../core/errors';
import { makeRationalExpr } from '../core/types';
import { ExactIntervalValue, normalizeIntervalValue, normalizeIntervalValues, parseIntervalValueKeys, intervalValueKey, compareIntervalValues, equalIntervalValues, composeIntervalValues, powerIntervalValue, divideIntervalValues, evaluateIntervalValueCents } from '../core/intervalValue';
import { hzToPitch, pitchToHz, transpose } from '../convert/continuousPitch';
// Pure exact tuning inventory. No scale, event, transport or UI semantics.
export interface TuningMember { readonly id: string; readonly interval: ExactIntervalValue; readonly label?: string; }
export interface TuningReference { readonly format: 'xen-tuning-reference-v1'; readonly id: string; readonly rootHz: number; readonly period: ExactIntervalValue|null; readonly members: readonly TuningMember[]; }
export interface TuningReferenceSpec { id: string; rootHz: number; period: ExactIntervalValue|null; members: readonly TuningMember[]; }
export interface TuningPosition { readonly memberId: string; readonly periodIndex: bigint; }
export interface EvaluatedTuningPosition { readonly tuningId: string; readonly memberId: string; readonly periodIndex: bigint; readonly interval: ExactIntervalValue; readonly pitch: number; readonly hz: number; }
export interface EvaluatedTuningGroup { readonly interval: ExactIntervalValue; readonly pitch: number; readonly hz: number; readonly members: readonly EvaluatedTuningPosition[]; }
export interface EqualDivisionTuningSpec { id: string; rootHz: number; period: ExactIntervalValue; divisions: number; }
export interface JustIntonationTuningSpec { id: string; rootHz: number; period: BigRational|null; members: readonly {id:string; ratio:BigRational; label?:string}[]; }
export const TUNING_REFERENCE_LIMITS=Object.freeze({members:512,terms:4096,positions:512,index:1000000,comparisons:8192,text:1048576});
export const TUNING_REFERENCE_FORMAT='xen-tuning-reference-v1'as const;
const trKnown=new WeakSet<TuningReference>();
const trOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function trFail(msg: string): never{throw new InvariantViolationError('Tuning reference: '+msg);}
function trRecord(o: unknown,required: readonly string[],optional: readonly string[]=[]): asserts o is Record<string,unknown>{
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k))||required.some(k=>!Object.prototype.hasOwnProperty.call(o,k)))trFail('invalid record fields.');
}
function trId(id: unknown): string{
 if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))trFail('invalid identity.');
 return id;
}
function trLabel(label: unknown): string{
 if(typeof label!=='string'||label.length>256)trFail('invalid label.');
 return label;
}
function trIndex(i: bigint){
 if(typeof i!=='bigint'||i < -BigInt(TUNING_REFERENCE_LIMITS.index)||i>BigInt(TUNING_REFERENCE_LIMITS.index))trFail('period index limit exceeded.');
 return i;
}
function trCheck(t: TuningReference){
 if(!trKnown.has(t))trFail('expected validated tuning reference.');
 return t;
}
function trPeriod(p: ExactIntervalValue){
 if(compareIntervalValues(p,trOne)<=0)trFail('period must exceed unison.');
 return p;
}
// Exact proportional log coordinates are common in ED and generator tuning.
// Return a rational exponent only if the complete vectors are proportional.
function trProportional(value: ExactIntervalValue,period: ExactIntervalValue): BigRational|null{
 intervalValueKey(value);intervalValueKey(period);
 if(value.terms.length===0)return BigRational.from(0n);
 if(value.terms.length!==period.terms.length)return null;
 const first=period.terms[0]!,vfirst=value.terms[0]!;
 if(first.prime!==vfirst.prime)return null;
 const q=vfirst.exponent.div(first.exponent);
 for(let i=0;i<period.terms.length;i++){
  const p=period.terms[i]!,v=value.terms[i]!;
  if(p.prime!==v.prime||!p.exponent.mul(q).eq(v.exponent))return null;
 }
 return q;
}
function trFloor(q: BigRational){const n=q.num/q.den;return q.num<0n&&q.num%q.den!==0n?n-1n:n;}
// Unique value = period^index * remainder, 1 <= remainder < period.
// No float-derived floor. Exponential bracket then integer binary search.
export function reduceIntervalValueToPeriod(value: ExactIntervalValue,period: ExactIntervalValue): {readonly index:bigint;readonly remainder:ExactIntervalValue}{
 trPeriod(period);intervalValueKey(value);
 const q=trProportional(value,period);
 let index: bigint;
 const power=(i: bigint)=>powerIntervalValue(period,BigRational.from(trIndex(i)));
 if(q!==null)index=trIndex(trFloor(q));
 else{
  const cmp=(i: bigint)=>compareIntervalValues(value,power(i));
  let lo=0n,hi=0n;
  const limit=BigInt(TUNING_REFERENCE_LIMITS.index);
  if(compareIntervalValues(value,trOne)>=0){
   hi=1n;
   while(cmp(hi)>=0){
    lo=hi;if(hi===limit){
     // Test the exclusive upper bound without generating an allowed position.
     if(compareIntervalValues(value,powerIntervalValue(period,BigRational.from(limit+1n)))>=0)trFail('period index limit exceeded.');
     return Object.freeze({index:lo,remainder:divideIntervalValues(value,power(lo))});
    }
    hi=hi*2n>limit?limit:hi*2n;
   }
  }else{
   lo=-1n;
   while(cmp(lo)<0){hi=lo;if(lo===-limit)trFail('period index limit exceeded.');lo=lo*2n < -limit?-limit:lo*2n;}
  }
  while(hi-lo>1n){const mid=lo+(hi-lo)/2n;if(cmp(mid)>=0)lo=mid;else hi=mid;}
  index=trIndex(lo);
 }
 return Object.freeze({index,remainder:divideIntervalValues(value,power(index))});
}
export function createTuningReference(spec: TuningReferenceSpec): TuningReference{
 trRecord(spec,['id','rootHz','period','members']);
 const id=trId(spec.id),rootHz=spec.rootHz,period=spec.period;
 if(!Number.isFinite(rootHz)||rootHz<=0)trFail('reference frequency must be finite and positive.');
 if(period!==null)trPeriod(period);
 if(!Array.isArray(spec.members)||!spec.members.length||spec.members.length>TUNING_REFERENCE_LIMITS.members)trFail('member count limit or empty inventory.');
 const ids=new Set<string>();let terms=period?.terms.length??0,comparisons=0;
 const cmp=(a: ExactIntervalValue,b: ExactIntervalValue)=>{if(++comparisons>TUNING_REFERENCE_LIMITS.comparisons)trFail('comparison work limit exceeded.');return compareIntervalValues(a,b);};
 const members=Array.from(spec.members,(m:TuningMember)=>{
  trRecord(m,['id','interval'],['label']);
  const id=trId(m.id);if(ids.has(id))trFail('duplicate member identity.');ids.add(id);
  intervalValueKey(m.interval);
  if((terms+=m.interval.terms.length)>TUNING_REFERENCE_LIMITS.terms)trFail('aggregate term limit exceeded.');
  if(period!==null&&(cmp(m.interval,trOne)<0||cmp(m.interval,period)>=0))trFail('member outside half-open period.');
  return Object.freeze({id,interval:m.interval,...(Object.prototype.hasOwnProperty.call(m,'label')?{label:trLabel(m.label)}:{})});
 }).sort((a,b)=>cmp(a.interval,b.interval)||(a.id<b.id?-1:a.id>b.id?1:0));
 const result=Object.freeze({format:TUNING_REFERENCE_FORMAT,id,rootHz,period,members:Object.freeze(members)});
 trKnown.add(result);return result;
}
export function createEqualDivisionTuning(spec: EqualDivisionTuningSpec): TuningReference{
 trRecord(spec,['id','rootHz','period','divisions']);
 const {id,rootHz,period,divisions}=spec;
 trPeriod(period);
 if(!Number.isSafeInteger(divisions)||divisions<1||divisions>TUNING_REFERENCE_LIMITS.members||period.terms.length*divisions+period.terms.length>TUNING_REFERENCE_LIMITS.terms)trFail('division count or aggregate term limit exceeded.');
 return createTuningReference({id,rootHz,period,members:Array.from({length:divisions},(_,k)=>({id:'step-'+k,interval:powerIntervalValue(period,BigRational.from(BigInt(k),BigInt(divisions)))}))});
}
export function createJustIntonationTuning(spec: JustIntonationTuningSpec): TuningReference{
 trRecord(spec,['id','rootHz','period','members']);
 if(!Array.isArray(spec.members)||!spec.members.length||spec.members.length>TUNING_REFERENCE_LIMITS.members)trFail('member count limit or empty inventory.');
 const expressions=Array.from(spec.members,m=>{
  trRecord(m,['id','ratio'],['label']);trId(m.id);
  if(!(m.ratio instanceof BigRational))trFail('expected exact rational ratio.');
  return makeRationalExpr(m.ratio);
 });
 if(spec.period!==null){if(!(spec.period instanceof BigRational))trFail('expected exact rational period.');expressions.push(makeRationalExpr(spec.period));}
 const normalized=normalizeIntervalValues(expressions);
 return createTuningReference({id:spec.id,rootHz:spec.rootHz,period:spec.period===null?null:normalized[spec.members.length]!,members:spec.members.map((m,i)=>({id:m.id,interval:normalized[i]!,...(Object.prototype.hasOwnProperty.call(m,'label')?{label:trLabel(m.label)}:{})}))});
}
function trPosition(t: TuningReference,pos: TuningPosition): {memberId:string;periodIndex:bigint;interval:ExactIntervalValue}{
 trRecord(pos,['memberId','periodIndex']);
 const m=t.members.find(v=>v.id===pos.memberId);if(!m)trFail('unknown member identity.');
 const index=trIndex(pos.periodIndex);
 if(t.period===null&&index!==0n)trFail('finite inventory has no repetition.');
 const interval=index===0n?m.interval:composeIntervalValues(m.interval,powerIntervalValue(t.period!,BigRational.from(index)));
 return {memberId:m.id,periodIndex:index,interval};
}
// Evaluate a bounded batch in exact acoustic order. Preserve exact aliases,
// reject collapsed or reversed distinct cents/Hz, including cross-period hits.
export function evaluateTuningPositions(input: TuningReference,positions: readonly TuningPosition[]): readonly EvaluatedTuningGroup[]{
 const t=trCheck(input);
 if(!Array.isArray(positions)||positions.length>TUNING_REFERENCE_LIMITS.positions)trFail('position count limit exceeded.');
 let comparisons=0,terms=0;
 const ids=new Set<string>();
 const items=Array.from(positions,pos=>{
  const p=trPosition(t,pos),key=p.memberId+':'+p.periodIndex;
  if(ids.has(key))trFail('duplicate position.');ids.add(key);
  if((terms+=p.interval.terms.length)>TUNING_REFERENCE_LIMITS.terms)trFail('aggregate term limit exceeded.');
  return p;
 }).sort((a,b)=>{
  if(++comparisons>TUNING_REFERENCE_LIMITS.comparisons)trFail('comparison work limit exceeded.');
  return compareIntervalValues(a.interval,b.interval)||(a.memberId<b.memberId?-1:a.memberId>b.memberId?1:0)||(a.periodIndex<b.periodIndex?-1:a.periodIndex>b.periodIndex?1:0);
 });
 const result: EvaluatedTuningGroup[]=[];
 let i=0;
 while(i<items.length){
  const first=items[i++]!,interval=first.interval,relative=evaluateIntervalValueCents(interval);
  const root=hzToPitch(t.rootHz),pitch=transpose(root,relative),hz=intervalValueKey(interval)===''?t.rootHz:pitchToHz(pitch);
  if(relative!==0&&(pitch===root||hz===t.rootHz))trFail('distinct interval collapses at reference precision.');
  const previous=result[result.length-1];
  if(previous&&(!(pitch>previous.pitch)||!(hz>previous.hz)))trFail('distinct pitches collapse or reverse at numerical precision.');
  const members=[first];
  while(i<items.length&&equalIntervalValues(interval,items[i]!.interval))members.push(items[i++]!);
  result.push(Object.freeze({interval,pitch,hz,members:Object.freeze(members.map(m=>Object.freeze({tuningId:t.id,...m,pitch,hz})))}));
 }
 return Object.freeze(result);
}
export function evaluateTuningPosition(t: TuningReference,position: TuningPosition): EvaluatedTuningPosition{
 return evaluateTuningPositions(t,[position])[0]!.members[0]!;
}
export function evaluateTuningInventory(t: TuningReference,periodIndex: bigint=0n): readonly EvaluatedTuningGroup[]{
 trCheck(t);trIndex(periodIndex);return evaluateTuningPositions(t,t.members.map(m=>({memberId:m.id,periodIndex})));
}
export function serializeTuningReference(t: TuningReference): string{
 trCheck(t);
 const json=JSON.stringify({format:TUNING_REFERENCE_FORMAT,id:t.id,rootHz:t.rootHz,period:t.period===null?null:intervalValueKey(t.period),members:t.members.map(m=>({id:m.id,interval:intervalValueKey(m.interval),...(m.label===undefined?{}:{label:m.label})}))});
 if(json.length>TUNING_REFERENCE_LIMITS.text)trFail('serialization text limit exceeded.');
 // Do not emit an inventory whose collective prime proofs exceed the
 // decoder's shared validation budget, even if its values were constructed
 // independently under separate budgets.
 parseIntervalValueKeys([...t.members.map(m=>intervalValueKey(m.interval)),...(t.period===null?[]:[intervalValueKey(t.period)])]);
 return json;
}
export function deserializeTuningReference(json: string): TuningReference{
 if(typeof json!=='string'||json.length>TUNING_REFERENCE_LIMITS.text)trFail('serialization text limit exceeded.');
 const raw: unknown=JSON.parse(json);
 trRecord(raw,['format','id','rootHz','period','members']);
 if(raw.format!==TUNING_REFERENCE_FORMAT||typeof raw.rootHz!=='number'||!Array.isArray(raw.members)||!raw.members.length||raw.members.length>TUNING_REFERENCE_LIMITS.members)trFail('invalid tuning reference schema.');
 const ids=new Set<string>();
 const rows=Array.from(raw.members,m=>{
  trRecord(m,['id','interval'],['label']);const id=trId(m.id);
  if(ids.has(id)||typeof m.interval!=='string')trFail('duplicate identity or invalid interval key.');ids.add(id);
  return {id,interval:m.interval,...(Object.prototype.hasOwnProperty.call(m,'label')?{label:trLabel(m.label)}:{})};
 });
 if(raw.period!==null&&typeof raw.period!=='string')trFail('invalid period key.');
 const keys=rows.map(r=>r.interval);if(raw.period!==null)keys.push(raw.period);
 const values=parseIntervalValueKeys(keys);
 return createTuningReference({id:trId(raw.id),rootHz:raw.rootHz,period:raw.period===null?null:values[rows.length]!,members:rows.map((r,i)=>({...r,interval:values[i]!}))});
}

// Cheap validated-object guard for pure reference consumers.
export function isTuningReference(value:unknown):value is TuningReference{return typeof value==='object'&&value!==null&&trKnown.has(value as TuningReference);}

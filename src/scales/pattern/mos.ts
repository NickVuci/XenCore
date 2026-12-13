import {BigRational} from '../../core/bigRational';
import {InvariantViolationError} from '../../core/errors';
import {makeRationalExpr} from '../../core/types';
import {ExactIntervalValue,normalizeIntervalValue,compareIntervalValues,composeIntervalValues,powerIntervalValue,equalIntervalValues} from '../../core/intervalValue';
import type {TuningReference} from '../../tuning/reference';
import {ExactScale,createExactScale,createScaleFromTuning} from '../exactScale';
// Abstract balanced cyclic words; nominal identities survive acoustic degeneracy.
 export type MosLetter='L'|'s';
export interface MosDegree {readonly id:string;readonly outgoing:MosLetter;}
export interface MosPattern {readonly largeCount:number;readonly smallCount:number;readonly repetitions:number;readonly primitiveLength:number;readonly degrees:readonly MosDegree[];readonly notation:string;}
export interface MosGenerator {readonly genericDistance:number;readonly largeSteps:number;readonly smallSteps:number;readonly startDegreeId:string;readonly degreeIds:readonly string[];}
export interface MosRealization {readonly pattern:MosPattern;readonly period:ExactIntervalValue;readonly primitivePeriod:ExactIntervalValue;readonly large:ExactIntervalValue;readonly small:ExactIntervalValue;readonly form:'distinct'|'equalized'|'collapsed';readonly nominalDegrees:readonly {readonly id:string;readonly interval:ExactIntervalValue;readonly acousticDegreeId:string;readonly periodIndex:bigint}[];readonly scale:ExactScale;readonly generators:readonly {readonly nominal:MosGenerator;readonly interval:ExactIntervalValue}[];} 
export const MOS_LIMITS=Object.freeze({degrees:256,rotation:1000000,weightBits:128});
const mosKnown=new WeakSet <MosPattern> ();
const mosOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function mosFail(message : string ) : never {throw new InvariantViolationError('MOS: '+message);}
function mosGcd(a : number ,b : number ){while(b){const r=a%b;a=b;b=r;}return a;}
function mosCheck(p : MosPattern ){if(!mosKnown.has(p))mosFail('expected validated pattern.');return p;}
function mosCounts(a : number ,b : number ){
 if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<1||b<1||a+b>MOS_LIMITS.degrees)mosFail('positive integer counts and degree limit required.');
}
function mosStore(degrees : readonly MosDegree[] ,a : number ,b : number ) : MosPattern {
 const repetitions=mosGcd(a,b),p=Object.freeze({largeCount:a,smallCount:b,repetitions,primitiveLength:(a+b)/repetitions,degrees:Object.freeze([...degrees]),notation:a+'L '+b+'s'});
 mosKnown.add(p);return p;
}
// Upper mechanical word: ceil((i+1)a/n)-ceil(ia/n).
export function createMosPattern(largeCount : number ,smallCount : number ) : MosPattern {
 mosCounts(largeCount,smallCount);const n=largeCount+smallCount;
 return mosStore(Array.from({length:n},(_,i)=>Object.freeze({id:'d-'+i,outgoing:(Math.ceil((i+1)*largeCount/n)>Math.ceil(i*largeCount/n)?'L':'s') as MosLetter })),largeCount,smallCount);
}
// Explicit word validation: every cyclic window length differs by at most one
// in number of Ls. Do not accept an arbitrary two-size pattern as MOS.
export function parseMosPattern(word : string ) : MosPattern {
 if(typeof word!=='string'||word.length>MOS_LIMITS.degrees||!/^[Ls]+$/.test(word))mosFail('expected compact L/s word.');
 const a=Array.from(word).filter(x=>x==='L').length,n=word.length;mosCounts(a,n-a);
 for(let d=1;d<n;d++){
  let count=0;for(let i=0;i<d;i++)if(word[i]==='L')count++;
  let lo=count,hi=count;
  for(let i=1;i<n;i++){count+=Number(word[(i+d-1)%n]==='L')-Number(word[i-1]==='L');lo=Math.min(lo,count);hi=Math.max(hi,count);if(hi-lo>1)mosFail('word is not cyclically balanced.');}
 }
 return mosStore(Array.from(word,(outgoing,i)=>Object.freeze({id:'d-'+i,outgoing:outgoing as MosLetter })),a,n-a);
}
export function rotateMosPattern(pattern : MosPattern ,offset : number ) : MosPattern {
 const p=mosCheck(pattern),n=p.degrees.length;
 if(!Number.isSafeInteger(offset)||Math.abs(offset)>MOS_LIMITS.rotation)mosFail('rotation limit exceeded.');
 const k=((offset%n)+n)%n;
 return mosStore([...p.degrees.slice(k),...p.degrees.slice(0,k)],p.largeCount,p.smallCount);
}
// Recover both complementary generators in the primitive period from
// symbolic windows, independent of tuning. For each coprime generic span,
// the common composition must occur m-1 times (one exceptional window).
export function recoverMosGenerators(pattern : MosPattern ) : readonly MosGenerator[] {
 const p=mosCheck(pattern),m=p.primitiveLength,word=p.degrees.slice(0,m),result : MosGenerator[] =[];
 for(let d=1;d<m;d++){
  if(mosGcd(d,m)!==1)continue;
  let count=word.slice(0,d).filter(x=>x.outgoing==='L').length;
  const counts=word.map((x,i)=>{
   const current=count;
   count+=Number(word[(i+d)%m]!.outgoing==='L')-Number(x.outgoing==='L');
   return current;
  });
  for(const a of new Set(counts)){
   if(counts.filter(x=>x===a).length!==m-1)continue;
   const exceptional=counts.findIndex(x=>x!==a),start=(exceptional+d)%m;
   const indices=Array.from({length:m},(_,i)=>(start+i*d)%m);
   if(indices.slice(0,-1).some(i=>counts[i]!==a))mosFail('invalid generator witness.');
   result.push(Object.freeze({genericDistance:d,largeSteps:a,smallSteps:d-a,startDegreeId:word[start] ! .id,degreeIds:Object.freeze(indices.map(i=>word[i] ! .id))}));
  }
 }
 return Object.freeze(result);
}
function mosPow(v : ExactIntervalValue ,n : number ){return powerIntervalValue(v,BigRational.from(BigInt(n)));}
// Given independently exact L and s intervals, derive total span.
// L>=s>=unison; reverse-labelled (backwards) MOS not accepted.
export function realizeMosSteps(pattern : MosPattern ,id : string ,large : ExactIntervalValue ,small : ExactIntervalValue ) : MosRealization {
 const p=mosCheck(pattern);
 if(compareIntervalValues(small,mosOne)<0||compareIntervalValues(large,small)<0||compareIntervalValues(large,mosOne)<=0)mosFail('require L >= s >= unison and L > unison.');
 const period=composeIntervalValues(mosPow(large,p.largeCount),mosPow(small,p.smallCount));
 const primitivePeriod=powerIntervalValue(period,BigRational.from(1n,BigInt(p.repetitions)));
 let position=mosOne;
 const members=p.degrees.map(d=>{const value=position;position=composeIntervalValues(position,d.outgoing==='L'?large:small);return {id:d.id,interval:value};});
 if(!equalIntervalValues(position,period))mosFail('period closure failure.');
 const scale=createExactScale({id,period,members});
 constructions.set(scale.degrees[0]!,Object.freeze({pattern:p,large,small}));
 const bySource=new Map <string,{id:string;periodIndex:bigint}> ();
 for(const d of scale.degrees)for(const q of d.provenance)bySource.set(q.id,{id:d.id,periodIndex:q.periodIndex});
 const nominalDegrees=members.map(d=>{const target=bySource.get(d.id);if(!target)mosFail('missing nominal identity.');return Object.freeze({...d,acousticDegreeId:target.id,periodIndex:target.periodIndex});});
 const generators=recoverMosGenerators(p).map(nominal=>Object.freeze({nominal,interval:composeIntervalValues(mosPow(large,nominal.largeSteps),mosPow(small,nominal.smallSteps))}));
 const form=equalIntervalValues(small,mosOne)?'collapsed':equalIntervalValues(large,small)?'equalized':'distinct';
 return Object.freeze({pattern:p,period,primitivePeriod,large,small,form,nominalDegrees:Object.freeze(nominalDegrees),scale,generators:Object.freeze(generators)});
}
// Exact log-size weights. 1:1 equalized, 1:0 collapsed. Rational hardness
// h is L/s in logarithmic units, NOT the quotient of frequency ratios.
export function realizeMosWeights(pattern : MosPattern ,id : string ,period : ExactIntervalValue ,largeWeight : BigRational ,smallWeight : BigRational ) : MosRealization {
 const p=mosCheck(pattern);
 for(const w of [largeWeight,smallWeight])if(!(w instanceof BigRational)||typeof w.num!=='bigint'||typeof w.den!=='bigint'||w.den<=0n||(w.num<0n?-w.num:w.num).toString(2).length>MOS_LIMITS.weightBits||w.den.toString(2).length>MOS_LIMITS.weightBits)mosFail('invalid or oversized rational weight.');
 if(smallWeight.num<0n||largeWeight.num<=0n||largeWeight.cmp(smallWeight)<0)mosFail('require large weight >= small weight >= 0 and positive large weight.');
 if(compareIntervalValues(period,mosOne)<=0)mosFail('period must exceed unison.');
 const total=largeWeight.mul(BigRational.from(BigInt(p.largeCount))).add(smallWeight.mul(BigRational.from(BigInt(p.smallCount))));
 const r=realizeMosSteps(p,id,powerIntervalValue(period,largeWeight.div(total)),powerIntervalValue(period,smallWeight.div(total)));
 if(!equalIntervalValues(r.period,period))mosFail('requested period closure failure.');
 constructions.set(r.scale.degrees[0]!,Object.freeze({pattern:p,large:r.large,small:r.small,weights:Object.freeze([largeWeight.toFractionString(),smallWeight.toFractionString()])}));
 return r;
}
export function realizeMosHardness(pattern : MosPattern ,id : string ,period : ExactIntervalValue ,hardness : BigRational ) : MosRealization {
 return realizeMosWeights(pattern,id,period,hardness,BigRational.from(1n));
}

// Transposition shares immutable degrees, and modal views retain the base.
// This keeps the recipe attached without making the acoustic scale cyclic.
export interface MosConstruction {
 readonly pattern:MosPattern
 readonly large:ExactIntervalValue
 readonly small:ExactIntervalValue
 readonly weights?:readonly string[]
}
const constructions=new WeakMap<object,MosConstruction>()
export function mosConstruction(s:ExactScale){return constructions.get(s.degrees[0]!)}

// Retain BOTH the historical tuning selection and its nominal MOS. Only
// exact agreement can establish this link. Each call creates fresh degrees.
export function createMosSelection(
 id:string,tuning:TuningReference,memberIds:readonly string[],pattern:MosPattern,
 largeWeight:BigRational,smallWeight:BigRational,
):ExactScale{
 if(!tuning.period)mosFail('a MOS selection requires a periodic tuning.')
 const s=createScaleFromTuning(id,tuning,memberIds)
 const r=realizeMosWeights(pattern,id,tuning.period,largeWeight,smallWeight)
 if(r.form!=='distinct'||memberIds.length!==r.scale.degrees.length||
    s.degrees.length!==memberIds.length||s.degrees.some((d,i)=>!equalIntervalValues(d.interval,r.scale.degrees[i]!.interval)))
   mosFail('selection differs from the nominal MOS.')
 constructions.set(s.degrees[0]!,mosConstruction(r.scale)!)
 return s
}

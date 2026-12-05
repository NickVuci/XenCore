// Exact additive temporal coordinates, independent of pitch and playback.
import {BigRational,ratioToApproxNumber} from '../xen-math/index.mjs';
const ZERO=BigRational.fromInt(0), SIXTY=BigRational.fromInt(60);
export const MAX_CYCLE_STEPS=256;
const metadata=new WeakMap();
function exact(value){
  if(typeof value==='bigint')return BigRational.fromInt(value);
  if(typeof value==='number'&&Number.isSafeInteger(value))return BigRational.fromInt(value);
  if(typeof value==='string'&&/^[+-]?\d+(?:\/\d+)?$/.test(value)){
    const [n,d='1']=value.split('/');
    return BigRational.from(BigInt(n),BigInt(d));
  }
  throw new TypeError('Expected an exact integer or fraction string.');
}
function positive(value){
  const r=exact(value);
  if(r.num<=0n)throw new RangeError('Duration or tempo must be positive.');
  return r;
}
const str=r=>r.toFractionString();
export function canonicalBeat(value){return str(exact(value));}
export function addBeats(a,b){return str(exact(a).add(exact(b)));}
export function subtractBeats(a,b){return str(exact(a).sub(exact(b)));}
export function scaleBeats(a,factor){return str(exact(a).mul(exact(factor)));}
export function compareBeats(a,b){return exact(a).cmp(exact(b));}
// BPM refers to the caller's chosen pulse, not necessarily a quarter note.
export function beatsToSecondsExact(beats,bpm){return str(exact(beats).mul(SIXTY).div(positive(bpm)));}
export function secondsToBeatsExact(seconds,bpm){return str(exact(seconds).mul(positive(bpm)).div(SIXTY));}
export function evaluateRhythmValue(value){
  const r=exact(value);
  return r.num===0n?0:(r.num<0n?-1:1)*ratioToApproxNumber(r.abs());
}
function numericalConversion(value,bpm,inverse){
  if(typeof value!=='number'||!Number.isFinite(value)||typeof bpm!=='number'||!Number.isFinite(bpm)||bpm<=0)
    throw new RangeError('Expected finite numerical position and positive BPM.');
  if(value===0)return 0;
  const result=value*(inverse?bpm/60:60/bpm);
  if(!Number.isFinite(result)||result===0)throw new RangeError('Temporal conversion outside numerical range.');
  return result;
}
export function beatsToSeconds(beats,bpm){return numericalConversion(beats,bpm,false);}
export function secondsToBeats(seconds,bpm){return numericalConversion(seconds,bpm,true);}
export function createRhythmCycle(steps){
  if(!Array.isArray(steps)||steps.length<1||steps.length>MAX_CYCLE_STEPS)
    throw new RangeError('A cycle must contain 1–256 positive durations.');
  const durations=Array.from(steps,positive),offsets=[];
  let total=ZERO;
  for(const step of durations){offsets.push(total);total=total.add(step);}
  const cycle=Object.freeze({format:'xen-rhythm-cycle-v1',steps:Object.freeze(durations.map(str))});
  metadata.set(cycle,{total,offsets,durations});
  return cycle;
}
export function validateRhythmCycle(cycle){
  if(metadata.has(cycle))return cycle;
  if(!cycle||typeof cycle!=='object'||cycle.format!=='xen-rhythm-cycle-v1'||Object.keys(cycle).length!==2||!Array.isArray(cycle.steps)||Array.from(cycle.steps).some(s=>typeof s!=='string'))
    throw new TypeError('Invalid rhythm cycle format.');
  return createRhythmCycle(cycle.steps);
}
function data(cycle){return metadata.get(validateRhythmCycle(cycle));}
export function cycleDuration(cycle){return str(data(cycle).total);}
export function cycleOnsets(cycle){return Object.freeze(data(cycle).offsets.map(str));}
export function rotateRhythmCycle(input,rotation){
  const c=validateRhythmCycle(input);
  if(!Number.isSafeInteger(rotation))throw new RangeError('Rotation must be a safe integer.');
  const n=c.steps.length,i=((rotation%n)+n)%n;
  return i===0?c:createRhythmCycle([...c.steps.slice(i),...c.steps.slice(0,i)]);
}
// Mathematical floor for negative coordinates. Exact boundaries belong to the next step.
export function locateBeat(cycle,beat,origin=0){
  const {total,offsets,durations}=data(cycle);
  const relative=exact(beat).sub(exact(origin)),q=relative.div(total);
  let index=q.num/q.den;
  if(q.num<0n&&q.num%q.den!==0n)index--;
  const phase=relative.sub(total.mul(BigRational.fromInt(index)));
  let lo=0,hi=offsets.length;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(offsets[mid].cmp(phase)<=0)lo=mid;else hi=mid;}
  return Object.freeze({cycleIndex:index.toString(),phase:str(phase),stepIndex:lo,offsetInStep:str(phase.sub(offsets[lo])),stepDuration:str(durations[lo])});
}
export function subdivideDuration(duration,weights){
  const target=positive(duration),{total,durations}=data(createRhythmCycle(weights));
  return Object.freeze(durations.map(w=>str(target.mul(w).div(total))));
}
export function serializeRhythmCycle(cycle){return JSON.stringify(validateRhythmCycle(cycle));}
export function deserializeRhythmCycle(json){return validateRhythmCycle(JSON.parse(json));}

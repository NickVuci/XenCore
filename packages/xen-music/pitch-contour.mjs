// B.03.5b: in-memory pitch anchoring, independent of temporal anchoring.
// Existing absolute events, serializers and UI are deliberately unchanged.
import {absolutePitchIdentity,intervalPitchIdentity,resolveMusicalPitch,composeIntervalValues,
 intervalValueKey,equalIntervalValues,divideIntervalValues,intervalValueToRational,BigRational,evaluateIntervalValueCents,hzToPitch,PITCH_IDENTITY_LIMITS} from '../xen-math/index.mjs';
import {MIN_FREQUENCY,MAX_FREQUENCY} from '../xen-math/frequency.mjs';
import {rationalString} from './strict-json.mjs';
import {MAX_EVENTS} from './model.mjs';
import {createSecondsEvent,createBeatEvent,validateAnchoredEvent,createAnchoredProject,realizeAnchoredProject,numberToExactTime} from './anchored.mjs';
import {toAudioEvents} from './audio-events.mjs';

const bound=new WeakSet(),projects=new WeakMap();
const LOW=hzToPitch(MIN_FREQUENCY),HIGH=hzToPitch(MAX_FREQUENCY);
export const PITCH_CONTOUR_TOLERANCE_CENTS=1e-8;
function fail(message){throw new RangeError('Pitch contour: '+message);}
function finite(n){if(!Number.isFinite(n))fail('expected finite cents.');return n===0?0:n;}
function checkedAdd(a,b){
 const p=finite(a+b);
 if(b!==0&&(p===a||Math.abs((p-a)-b)>PITCH_CONTOUR_TOLERANCE_CENTS))fail('translation loses numerical precision.');
 return p;
}
const native=e=>e.anchor==='seconds'?e.event:e;
const eventId=e=>bound.has(e)?e.id:native(validateAnchoredEvent(e)).id;
function audible(p){if(p<LOW||p>HIGH)fail('trajectory outside audible bounds.');return p;}
function signs(a,b){
 // Repeated exact offsets may remain equal. Distinct non-adjacent offsets
 // must not collapse merely because an intervening knot masks the change.
 const seen=new Map();
 for(let i=0;i<a.length;i++){
  if(seen.has(b[i])&&seen.get(b[i])!==a[i])fail('contour collapses or reverses.');
  seen.set(b[i],a[i]);
  if(i>0&&Math.sign(a[i]-a[i-1])!==Math.sign(b[i]-b[i-1]))fail('contour collapses or reverses.');
 }
}
function sameShift(before,after,delta){
 for(let i=0;i<before.length;i++){
  if(delta!==0&&after[i]===before[i])fail('transformation collapses at a knot.');
  if(Math.abs((after[i]-before[i])-delta)>PITCH_CONTOUR_TOLERANCE_CENTS)fail('transformation changes contour.');
 }
 signs(before,after);
}
function anchorValue(context,identity){
 const resolved=resolveMusicalPitch(context,identity);
 if(resolved.rootId===null||resolved.interval===null)fail('bind a symbolic interval or qualified degree; absolute is unbound.');
 return resolved;
}
function replace(e,pitches){
 const n=native(e),curve=n.pitchCurve.map((p,i)=>({...p,pitch:audible(pitches[i])}));
 return e.anchor==='seconds'?createSecondsEvent({...n,pitchCurve:curve}):createBeatEvent({...n,pitchCurve:curve});
}
function store(spec){const result=Object.freeze(spec);bound.add(result);return result;}
export function isPitchAnchoredContour(e){return bound.has(e);}

// Bind an explicitly selected native knot. preserve keeps the sound, storing
// a continuous event displacement; align moves that knot onto the anchor.
// Neither mode changes knot times, native interpolation or the held tail.
export function bindPitchContour(input,context,identity,{knotIndex=0,mode='preserve'}={}){
 if(bound.has(input))fail('detach before rebinding.');
 const e=validateAnchoredEvent(input),n=native(e),curve=n.pitchCurve;
 if(!Number.isSafeInteger(knotIndex)||knotIndex<0||knotIndex>=curve.length||curve.length>PITCH_IDENTITY_LIMITS.offsets)fail('invalid anchor knot or contour limit.');
 if(mode!=='preserve'&&mode!=='align')fail('invalid binding mode.');
 const base=anchorValue(context,identity).pitch,origin=curve[knotIndex].pitch;
 const displacementCents=mode==='preserve'?finite(origin-base):0;
 const offsets=Object.freeze(curve.map(p=>Object.freeze(e.anchor==='seconds'?
  {offsetSeconds:p.offsetSeconds,cents:finite(p.pitch-origin)}:
  {offsetBeats:p.offsetBeats,cents:finite(p.pitch-origin)})));
 const timing=e.anchor==='seconds'?{anchor:'seconds',start:n.start,duration:n.duration}:{anchor:'beats',startBeat:n.startBeat,durationBeats:n.durationBeats};
 const result=store({...timing,id:n.id,amplitude:n.amplitude,pitchAnchor:identity,knotIndex,displacementCents,offsets});
 const after=native(realizeNativePitchContour(result,context)).pitchCurve.map(p=>p.pitch);
 sameShift(curve.map(p=>p.pitch),after,mode==='preserve'?0:base-origin);
 return result;
}

// Realize directly in native seconds or exact beat coordinates, never by
// inverse tempo mapping. All extrema are knots (piecewise linear cents,
// with a held tail); thus the audible bounds cover the complete trajectory.
export function realizeNativePitchContour(input,context){
 if(!bound.has(input))return validateAnchoredEvent(input);
 const {anchor,id,amplitude,offsets,pitchAnchor,displacementCents}=input;
 const origin=checkedAdd(anchorValue(context,pitchAnchor).pitch,displacementCents);
 const pitches=offsets.map(p=>audible(checkedAdd(origin,p.cents)));
 signs(offsets.map(p=>p.cents),pitches);
 return anchor==='seconds'?createSecondsEvent({id,amplitude,start:input.start,duration:input.duration,
  pitchCurve:offsets.map((p,i)=>({offsetSeconds:p.offsetSeconds,pitch:pitches[i]}))}):
  createBeatEvent({anchor:'beats',id,amplitude,startBeat:input.startBeat,durationBeats:input.durationBeats,
   pitchCurve:offsets.map((p,i)=>({offsetBeats:p.offsetBeats,pitch:pitches[i]}))});
}
export function detachPitchContour(input,context){return realizeNativePitchContour(input,context);}

// Freeform movement retains symbolic anchor identity, using a separate
// numerical displacement. Absolute events remain absolute.
// A nonzero residual below the binary64 spacing at the anchor pitch is
// absorbed by realization, which then rejects it as lost precision. When the
// realized origin does move, store the exact zero realization produces: the
// realized curve is bit-identical. A move that vanishes still rejects.
function translatedDisplacement(input,context,delta){
 const next=checkedAdd(input.displacementCents,delta),base=anchorValue(context,input.pitchAnchor).pitch;
 if(next===0||base+next!==base)return next;
 if(Math.abs(next)>PITCH_CONTOUR_TOLERANCE_CENTS||base+input.displacementCents===base)fail('translation loses numerical precision.');
 return 0;
}
export function translatePitchContour(input,context,deltaCents){
 const delta=finite(deltaCents),before=realizeNativePitchContour(input,context);
 if(delta===0)return bound.has(input)?input:before;
 const old=native(before).pitchCurve.map(p=>p.pitch);
 const result=bound.has(input)?store({...input,displacementCents:translatedDisplacement(input,context,delta)}):
  replace(before,old.map(p=>checkedAdd(p,delta)));
 sameShift(old,native(realizeNativePitchContour(result,context)).pitchCurve.map(p=>p.pitch),delta);
 return result;
}

// Exact transposition composes normalized symbolic values on interval
// anchors. A degree has no unique scalar target for an arbitrary interval:
// require explicit conversion to interval identity rather than guessing.
export function transposePitchContourExact(input,context,interval,{degreePolicy='reject'}={}){
 if(!['reject','to-interval'].includes(degreePolicy))fail('invalid degree policy.');
 intervalValueKey(interval);
 const before=realizeNativePitchContour(input,context);
 if(!interval.terms.length)return bound.has(input)?input:before;
 const delta=evaluateIntervalValueCents(interval);
 if(!bound.has(input))return translatePitchContour(before,context,delta);
 const old=anchorValue(context,input.pitchAnchor);
 if(input.pitchAnchor.kind==='degree'&&degreePolicy!=='to-interval')fail('degree transpose needs explicit interval conversion.');
 const next=intervalPitchIdentity(old.rootId,composeIntervalValues(old.interval,interval));
 const result=store({...input,pitchAnchor:next});
 sameShift(native(before).pitchCurve.map(p=>p.pitch),native(realizeNativePitchContour(result,context)).pitchCurve.map(p=>p.pitch),delta);
 return result;
}

// A temporary in-memory aggregate, NOT a persistence format. The canonical
// native and seconds realizations are private derived data. Validate the
// entire project and all voices before returning any candidate.
export function createPitchContourProject({context=null,tempoMap=null,events=[]}={}){
 if(!Array.isArray(events)||events.length>MAX_EVENTS)fail('invalid project event list.');
 if(context!==null)resolveMusicalPitch(context,absolutePitchIdentity(0));
 const normalized=Object.freeze(Array.from(events,e=>bound.has(e)?e:validateAnchoredEvent(e)));
 const nativeProject=createAnchoredProject({tempoMap,events:normalized.map(e=>realizeNativePitchContour(e,context))});
 const realized=realizeAnchoredProject(nativeProject);
 toAudioEvents(realized); // full trajectory plus native audio-clock representability
 const result=Object.freeze({context,tempoMap:nativeProject.tempoMap,events:normalized});
 projects.set(result,{nativeProject,realized});return result;
}
function projectData(p){const d=projects.get(p);if(!d)fail('expected validated in-memory contour project.');return d;}
export function realizePitchContourProject(p,settings){
 const d=projectData(p);
 if(settings===undefined)return d.realized;
 const realized=realizeAnchoredProject(d.nativeProject,settings);
 toAudioEvents(realized);return realized;
}
export function toPitchContourAudioEvents(p,{warp,...audioOptions}={}){
 return toAudioEvents(realizePitchContourProject(p,warp),audioOptions);
}

// Roots are positive binary64 frequencies, hence exact dyadic rationals.
// A zero numerical change is allowed only if the exact interval quotient
// equals the exact root quotient. An irrational quotient cannot compensate.
function exactCompensation(oldContext,newContext,a,b){
 const oldHz=oldContext.roots.find(r=>r.id===a.rootId).hz,newHz=newContext.roots.find(r=>r.id===b.rootId).hz;
 if(oldHz===newHz)return equalIntervalValues(a.interval,b.interval);
 const rational=hz=>{const [n,d]=numberToExactTime(hz).split('/').map(BigInt);return BigRational.from(n,d);};
 try{return intervalValueToRational(divideIntervalValues(b.interval,a.interval)).eq(rational(oldHz).div(rational(newHz)));}
 catch{return false;} // unsupported exact proof must not silently accept
}

// Explicit context change, preserving identities, displacement and native
// offsets. Reject root rebinding here; dependency transactions belong to 5c.
export function retunePitchContourProject(p,context){
 projectData(p);
 for(const e of p.events)if(bound.has(e)){
  const a=anchorValue(p.context,e.pitchAnchor),b=anchorValue(context,e.pitchAnchor);
  if(a.rootId!==b.rootId)fail('root identity changed; explicit remapping is required.');
  if(a.pitch===b.pitch&&!exactCompensation(p.context,context,a,b))fail('retuning loses numerical precision.');
  sameShift(native(realizeNativePitchContour(e,p.context)).pitchCurve.map(k=>k.pitch),
   native(realizeNativePitchContour(e,context)).pitchCurve.map(k=>k.pitch),b.pitch-a.pitch);
 }
 return createPitchContourProject({context,tempoMap:p.tempoMap,events:p.events});
}
export function withPitchContourTempo(p,tempoMap){
 projectData(p);return createPitchContourProject({context:p.context,tempoMap,events:p.events});
}
function transformProject(p,ids,transform){
 projectData(p);
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)fail('select unique event IDs.');
 const pending=new Set(ids),events=p.events.map(e=>pending.delete(eventId(e))?transform(e):e);
 if(pending.size)fail('unknown event ID.');
 return createPitchContourProject({context:p.context,tempoMap:p.tempoMap,events});
}
export function transposePitchContourProjectExact(p,ids,interval,options){
 return transformProject(p,ids,e=>transposePitchContourExact(e,p.context,interval,options));
}
export function translatePitchContourProject(p,ids,delta){
 return transformProject(p,ids,e=>translatePitchContour(e,p.context,delta));
}

// B.03.5c: explicitly reassign an event-level identity without reconstructing
// the offsets from a rounded absolute curve. Native timing stays untouched.
export function reassignPitchContour(input,oldContext,newContext,identity,{mode='preserve'}={}){
 if(!bound.has(input))fail('expected bound contour.');
 if(mode!=='preserve'&&mode!=='follow')fail('invalid reassignment mode.');
 const before=realizeNativePitchContour(input,oldContext);
 const old=anchorValue(oldContext,input.pitchAnchor),next=anchorValue(newContext,identity);
 const oldPitch=native(before).pitchCurve[input.knotIndex].pitch;
 const displacementCents=mode==='preserve'?finite(oldPitch-next.pitch):input.displacementCents;
 const candidate=identity===input.pitchAnchor&&displacementCents===input.displacementCents?input:
  store({...input,pitchAnchor:identity,displacementCents});
 const delta=mode==='preserve'?0:next.pitch-old.pitch;
 if(mode==='follow'&&delta===0&&!exactCompensation(oldContext,newContext,old,next))fail('reassignment loses numerical precision.');
 sameShift(native(before).pitchCurve.map(k=>k.pitch),native(realizeNativePitchContour(candidate,newContext)).pitchCurve.map(k=>k.pitch),delta);
 return candidate;
}

// B.03.5d.2: direct reconstruction from canonical native coordinates.
// Validate before branding. Never infer offsets or displacement by rebinding.
export function reconstructPitchContour(spec,context){
 const plain=(o,fields)=>o&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o))&&
  Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k));
 const anchor=spec?.anchor;
 if(!['seconds','beats'].includes(anchor))fail('invalid native time anchor.');
 const timing=anchor==='seconds'?['start','duration']:['startBeat','durationBeats'];
 if(!plain(spec,['anchor','id','amplitude','pitchAnchor','knotIndex','displacementCents','offsets',...timing]))fail('invalid reconstruction fields.');
 if(!Array.isArray(spec.offsets)||!spec.offsets.length||spec.offsets.length>PITCH_IDENTITY_LIMITS.offsets||
  !Number.isSafeInteger(spec.knotIndex)||spec.knotIndex<0||spec.knotIndex>=spec.offsets.length)fail('invalid offset count or anchor knot.');
 const coordinate=anchor==='seconds'?'offsetSeconds':'offsetBeats';
 const offsets=Object.freeze(Array.from(spec.offsets,k=>{
  if(!plain(k,[coordinate,'cents']))fail('invalid offset fields.');
  return Object.freeze({[coordinate]:anchor==='seconds'?finite(k[coordinate]):rationalString(k[coordinate],'$.offsets.offsetBeats'),cents:finite(k.cents)});
 }));
 if(offsets[spec.knotIndex].cents!==0)fail('selected anchor knot must have zero offset.');
 const base=anchorValue(context,spec.pitchAnchor).pitch,displacementCents=finite(spec.displacementCents);
 const origin=checkedAdd(base,displacementCents),pitches=offsets.map(k=>audible(checkedAdd(origin,k.cents)));
 signs(offsets.map(k=>k.cents),pitches);
 const pitchCurve=offsets.map((k,i)=>({[coordinate]:k[coordinate],pitch:pitches[i]}));
 const n=anchor==='seconds'?createSecondsEvent({id:spec.id,start:spec.start,duration:spec.duration,amplitude:spec.amplitude,pitchCurve}).event:
  createBeatEvent({anchor,id:spec.id,startBeat:rationalString(spec.startBeat,'$.startBeat'),durationBeats:rationalString(spec.durationBeats,'$.durationBeats'),amplitude:spec.amplitude,pitchCurve});
 return store({anchor,...(anchor==='seconds'?{start:n.start,duration:n.duration}:{startBeat:n.startBeat,durationBeats:n.durationBeats}),
  id:n.id,amplitude:n.amplitude,pitchAnchor:spec.pitchAnchor,knotIndex:spec.knotIndex,displacementCents,offsets});
}

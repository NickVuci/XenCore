// Native pitch edits: no temporal inversion, no audio/UI state.
import {hzToPitch,snapPitchReference,isPitchReferenceCollection} from '../xen-math/index.mjs';
import {createEvent} from './model.mjs';
import {validateAnchoredProject,createAnchoredProject,createBeatEvent,createSecondsEvent,realizeAnchoredProject} from './anchored.mjs';
import {anchoredEventId} from './rhythmic-editing.mjs';
export const PITCH_EDIT_LIMITS=Object.freeze({snapQueries:4096,minPitch:hzToPitch(15),maxPitch:hzToPitch(16000)});
const plans=new WeakMap();
const native=e=>e.anchor==='beats'?e:e.event;
function fail(msg){throw new RangeError('Pitch edit: '+msg);}
function finite(x){if(!Number.isFinite(x))fail('expected finite pitch coordinate.');return x;}
function options(o,extra){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['minPitch','maxPitch',...extra].includes(k)))fail('invalid options.');
 const min=finite(o.minPitch??PITCH_EDIT_LIMITS.minPitch),max=finite(o.maxPitch??PITCH_EDIT_LIMITS.maxPitch);
 if(min>max||min<PITCH_EDIT_LIMITS.minPitch||max>PITCH_EDIT_LIMITS.maxPitch)fail('invalid audible bounds.');
 return {min,max};
}
function selected(project,ids){
 const p=validateAnchoredProject(project);
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)fail('select unique event IDs.');
 const set=new Set(ids),events=p.events.filter(e=>set.has(anchoredEventId(e)));
 if(events.length!==ids.length)fail('unknown selected event.');
 return {p,events,set};
}
function extrema(events){
 let low=Infinity,high=-Infinity;
 for(const e of events)for(const k of native(e).pitchCurve){low=Math.min(low,k.pitch);high=Math.max(high,k.pitch);}
 return {low,high};
}
function replace(e,curve){
 const n=native(e);
 if(curve.every((k,i)=>k.pitch===n.pitchCurve[i].pitch))return e;
 return e.anchor==='beats'?createBeatEvent({...e,pitchCurve:curve}):createSecondsEvent(createEvent({...n,pitchCurve:curve}));
}
function finish(s,kind,replacements,details,bounds){
 const events=s.p.events.map(e=>replacements.get(anchoredEventId(e))??e);
 const project=events.every((e,i)=>e===s.p.events[i])?s.p:createAnchoredProject({tempoMap:s.p.tempoMap,events});
 const realized=realizeAnchoredProject(project);
 for(const e of realized.events)if(s.set.has(e.id))for(const k of e.pitchCurve)if(k.pitch<bounds.min||k.pitch>bounds.max)fail('realized trajectory outside audible bounds.');
 const plan=Object.freeze({kind,project,realized,...details});plans.set(plan,s.p);return plan;
}
function translated(s,delta,bounds,anchor=null,guide=null){
 finite(delta);
 const {low,high}=extrema(s.events);
 if(delta<bounds.min-low||delta>bounds.max-high)fail('translation exceeds trajectory bounds.');
 const replacements=new Map();
 for(const e of s.events){
  const id=anchoredEventId(e),curve=native(e).pitchCurve.map((k,i)=>{
   const pitch=anchor&&id===anchor.eventId&&i===anchor.knotIndex?guide.pitch:k.pitch+delta;
   if(pitch<bounds.min||pitch>bounds.max)fail('translated knot outside audible bounds.');
   if(delta!==0&&pitch===k.pitch)fail('translation loses numerical precision.');
   return {...k,pitch};
  });
  const old=native(e).pitchCurve;
  for(let i=1;i<curve.length;i++)if(Math.sign(curve[i].pitch-curve[i-1].pitch)!==Math.sign(old[i].pitch-old[i-1].pitch))fail('translation collapses or reverses contour.');
  replacements.set(id,replace(e,curve));
 }
 return finish(s,guide?'anchor-quantization':'translation',replacements,{deltaCents:delta,guide,anchor},bounds);
}
export function planPitchTranslation(project,ids,deltaCents,o={}){
 const bounds=options(o,[]);return translated(selected(project,ids),deltaCents,bounds);
}
export function planPitchAnchorQuantization(project,ids,collection,o={}){
 const bounds=options(o,['anchor','targetPitch','selection','direction','tie']);
 const s=selected(project,ids),a=o.anchor;
 if(!a||Object.keys(a).length!==2||!Object.hasOwn(a,'eventId')||!Object.hasOwn(a,'knotIndex')||!Number.isSafeInteger(a.knotIndex)||a.knotIndex<0)fail('explicit selected anchor knot required.');
 const event=s.events.find(e=>anchoredEventId(e)===a.eventId),k=event&&native(event).pitchCurve[a.knotIndex];
 if(!k)fail('unknown selected anchor knot.');
 const {low,high}=extrema(s.events),min=k.pitch+(bounds.min-low),max=k.pitch+(bounds.max-high);
 if(min>max)fail('trajectory cannot fit audible bounds.');
 const guide=snapPitchReference(collection,finite(o.targetPitch??k.pitch),{selection:o.selection??'all',direction:o.direction??'nearest',tie:o.tie??'higher',minPitch:min,maxPitch:max});
 if(!guide)fail('no eligible pitch guide.');
 return translated(s,guide.pitch-k.pitch,bounds,Object.freeze({eventId:a.eventId,knotIndex:a.knotIndex}),guide);
}
// Explicit destructive contour transformation; never used implicitly by translation.
export function planPitchKnotRetuning(project,ids,collection,o={}){
 const bounds=options(o,['selection','direction','tie']),s=selected(project,ids);
 if(!isPitchReferenceCollection(collection))fail('expected validated pitch reference collection.');
 const cache=new Map(),replacements=new Map(),targets=[];
 for(const e of s.events){
  const id=anchoredEventId(e),curve=native(e).pitchCurve.map((k,knotIndex)=>{
   let guide=cache.get(k.pitch);
   if(!guide){
    if(cache.size>=PITCH_EDIT_LIMITS.snapQueries)fail('snap query limit exceeded.');
    guide=snapPitchReference(collection,k.pitch,{selection:o.selection??'all',direction:o.direction??'nearest',tie:o.tie??'higher',minPitch:bounds.min,maxPitch:bounds.max});
    if(!guide)fail('no eligible pitch guide.');
    cache.set(k.pitch,guide);
   }
   targets.push(Object.freeze({eventId:id,knotIndex,guide}));
   return {...k,pitch:guide.pitch};
  });
  replacements.set(id,replace(e,curve));
 }
 return finish(s,'knot-retuning',replacements,{targets:Object.freeze(targets)},bounds);
}
export function commitPitchEdit(project,plan){
 if(!plans.has(plan)||plans.get(plan)!==project)fail('invalid or stale pitch edit plan; recompute preview.');
 return plan.project;
}

// Explicit musical edit transactions. No grid display or audio side effects.
import {createEvent} from './model.mjs';
import {createAnchoredProject,validateAnchoredProject,createBeatEvent,createSecondsEvent,anchorEventToBeats,anchorEventToSeconds,realizeAnchoredProject} from './anchored.mjs';
import {addBeats,subtractBeats,compareBeats,nearestReferenceGuide,snapRhythmicTime} from '../xen-rhythm/index.mjs';
export const anchoredEventId=e=>e.anchor==='beats'?e.id:e.event.id;
function selection(p,ids){
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw new RangeError('Select unique event IDs.');
 const set=new Set(ids),events=p.events.filter(e=>set.has(anchoredEventId(e)));
 if(events.length!==ids.length)throw new RangeError('Unknown selected event.');
 return {set,events};
}
function checked(p,events){const next=createAnchoredProject({tempoMap:p.tempoMap,events});realizeAnchoredProject(next);return next;}
export function changeTemporalAnchor(project,ids,anchor,options={}){
 const p=validateAnchoredProject(project),{set}=selection(p,ids);
 if(!['beats','seconds'].includes(anchor))throw new TypeError('Unknown temporal anchor.');
 if(!p.tempoMap&&anchor==='beats')throw new RangeError('A tempo map is required.');
 return checked(p,p.events.map(e=>!set.has(anchoredEventId(e))?e:anchor==='beats'?anchorEventToBeats(e,p.tempoMap,options):anchorEventToSeconds(e,p.tempoMap,options)));
}
// One shared displacement in the anchor domain. No independent onset rounding,
// duration changes, pitch changes or knot quantization. Mixed-anchor selections
// require explicit separate operations rather than silently picking a domain.
export function quantizeAnchoredOnsets(project,ids,grid,{levelIds,tie='earlier'}={}){
 const p=validateAnchoredProject(project),{set,events}=selection(p,ids);
 if(!p.tempoMap)throw new RangeError('A tempo map is required.');
 const anchor=events[0].anchor;
 if(events.some(e=>e.anchor!==anchor))throw new RangeError('Quantize same-anchor groups separately.');
 if(anchor==='beats'){
  const first=events.reduce((a,e)=>compareBeats(e.startBeat,a)<0?e.startBeat:a,events[0].startBeat);
  const target=nearestReferenceGuide(grid,first,{levelIds,tie}).beat,delta=subtractBeats(target,first);
  if(delta==='0/1')return p;
  return checked(p,p.events.map(e=>set.has(anchoredEventId(e))?createBeatEvent({...e,startBeat:addBeats(e.startBeat,delta)}):e));
 }
 const first=Math.min(...events.map(e=>e.event.start));
 const target=snapRhythmicTime(grid,p.tempoMap,first,{levelIds,tie,minSeconds:0}).seconds,delta=target-first;
 if(delta===0)return p;
 return checked(p,p.events.map(e=>set.has(anchoredEventId(e))?createSecondsEvent(createEvent({...e.event,start:e.event.start===first?target:e.event.start+delta})):e));
}

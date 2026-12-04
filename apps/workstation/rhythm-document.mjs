// The canvas is a seconds projection, not the canonical storage of beat events.
import {createAnchoredProject,validateAnchoredProject,upgradeLegacyProject,realizeAnchoredProject,createBeatEvent,createSecondsEvent,anchorEventToBeats,anchoredEventId,toAudioEvents} from '../../packages/xen-music/index.mjs';
import {validateReferenceGrid,inverseProjectedBeat,snapRhythmicTime,subtractBeats,addBeats,scaleBeats} from '../../packages/xen-rhythm/index.mjs';
import {deserializeWorkstation,serializeWorkstation} from './project-file.mjs';
import {deserializeAnchoredWorkstation,serializeAnchoredWorkstation} from './anchored-file.mjs';
export const RHYTHM_WORKSTATION_FORMAT='xen-workstation-v3';
const cache=new WeakMap();
export function realizedMusic(input){
 const p=validateAnchoredProject(input);if(!cache.has(p))cache.set(p,realizeAnchoredProject(p));return cache.get(p);
}
export function encodeRhythmDocument(doc){
 if(!doc.anchored)return serializeWorkstation(doc.music,doc.reference);
 if(!doc.rhythm)return serializeAnchoredWorkstation(doc.anchored,doc.reference);
 return JSON.stringify({format:RHYTHM_WORKSTATION_FORMAT,music:doc.anchored,reference:doc.reference,rhythm:validateReferenceGrid(doc.rhythm)});
}
export function decodeRhythmDocument(json){
 const raw=JSON.parse(json);
 if(raw?.format==='xen-workstation-v1'||raw?.format==='xen-music-v1')return deserializeWorkstation(json);
 if(raw?.format===RHYTHM_WORKSTATION_FORMAT){
  if(Object.keys(raw).length!==4||!raw.rhythm||raw.music?.format!=='xen-music-v2')throw new TypeError('Invalid rhythmic workstation file.');
  const d=deserializeAnchoredWorkstation(JSON.stringify({format:'xen-workstation-v2',music:raw.music,reference:raw.reference}));
  if(!d.music.tempoMap)throw new RangeError('A rhythmic grid requires a tempo map.');
  return {music:realizedMusic(d.music),anchored:d.music,reference:d.reference,rhythm:validateReferenceGrid(raw.rhythm)};
 }
 const d=deserializeAnchoredWorkstation(json);
 return {music:realizedMusic(d.music),anchored:d.music,reference:d.reference,rhythm:null};
}
export function canonicalMusic(doc){return doc.anchored??upgradeLegacyProject(doc.music);}
export function withCanonicalMusic(doc,anchored,rhythm=doc.rhythm??null){
 const p=validateAnchoredProject(anchored),music=realizedMusic(p);
 if(rhythm&&!p.tempoMap)throw new RangeError('A rhythmic grid requires a tempo map.');
 toAudioEvents(music);return {...doc,music,anchored:p,rhythm};
}
function ratio(a,b){const [an,ad]=a.split('/').map(BigInt),[bn,bd]=b.split('/').map(BigInt);return (an*bd)+'/'+(ad*bn);}
function coordinate(doc,seconds,snap){
 const map=doc.anchored.tempoMap;
 if(snap&&doc.rhythm){
  const g=snapRhythmicTime(doc.rhythm,map,seconds);
  if(Math.abs(g.seconds-seconds)<=Math.max(1,Math.abs(seconds))*Number.EPSILON*8)return g.beat;
 }
 return inverseProjectedBeat(map,seconds);
}
// Preserve untouched events by identity; beat events retain exact offsets and
// durations on a move, and resize by a rational scale of every canonical knot.
export function reconcileCanvasEdit(doc,next,{snap=false,groupMove=false,newAnchor='seconds'}={}){
 if(!['seconds','beats'].includes(newAnchor))throw new RangeError('Unknown new event anchor.');
 if(!doc.anchored){if(newAnchor==='beats')throw new RangeError('A tempo map is required.');return {...doc,music:next};}
 if(next===doc.music)return doc;
 const originals=new Map(doc.music.events.map(e=>[e.id,e]));
 const source=new Map(doc.anchored.events.map(e=>[anchoredEventId(e),e]));
 const changed=next.events.filter(e=>originals.get(e.id)!==e);
 let sharedDelta=null;
 if(groupMove&&changed.length&&changed.every(e=>source.get(e.id)?.anchor==='beats')){
  const first=changed.reduce((a,e)=>originals.get(e.id).start<originals.get(a.id).start?e:a);
  if(first.start!==originals.get(first.id).start)sharedDelta=subtractBeats(coordinate(doc,first.start,snap),source.get(first.id).startBeat);
 }
 const events=next.events.map(e=>{
  const old=originals.get(e.id),canonical=source.get(e.id);
  if(!canonical){
   const wrapped=createSecondsEvent(e);
   if(newAnchor==='seconds')return wrapped;
   const converted=anchorEventToBeats(wrapped,doc.anchored.tempoMap,{mode:'numerical'});
   if(!snap)return converted;
   const startBeat=coordinate(doc,e.start,true),endBeat=coordinate(doc,e.start+e.duration,true);
   const durationBeats=subtractBeats(endBeat,startBeat),factor=ratio(durationBeats,converted.durationBeats);
   return createBeatEvent({...converted,startBeat,durationBeats,pitchCurve:converted.pitchCurve.map(p=>({...p,offsetBeats:scaleBeats(p.offsetBeats,factor)}))});
  }
  if(canonical.anchor==='seconds')return old===e?canonical:createSecondsEvent(e);
  if(old===e)return canonical;
  const delta=e.pitchCurve[0].pitch-old.pitchCurve[0].pitch;
  if(e.pitchCurve.length!==old.pitchCurve.length||e.pitchCurve.some((p,i)=>Math.abs(p.pitch-old.pitchCurve[i].pitch-delta)>1e-8))
   throw new RangeError('Edit beat-anchored pitch knots in their native coordinate or explicitly convert to seconds.');
  const startBeat=sharedDelta!==null?addBeats(canonical.startBeat,sharedDelta):e.start===old.start?canonical.startBeat:coordinate(doc,e.start,snap);
  const durationBeats=e.duration===old.duration?canonical.durationBeats:subtractBeats(coordinate(doc,e.start+e.duration,snap),startBeat);
  const factor=ratio(durationBeats,canonical.durationBeats);
  return createBeatEvent({...canonical,startBeat,durationBeats,amplitude:e.amplitude,pitchCurve:canonical.pitchCurve.map(p=>({offsetBeats:scaleBeats(p.offsetBeats,factor),pitch:p.pitch+delta}))});
 });
 return withCanonicalMusic(doc,createAnchoredProject({tempoMap:doc.anchored.tempoMap,events}));
}

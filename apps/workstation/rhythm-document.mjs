// The canvas is a seconds projection, not the canonical storage of beat events.
import {createAnchoredProject,validateAnchoredProject,upgradeLegacyProject,realizeAnchoredProject,createBeatEvent,createSecondsEvent,anchorEventToBeats,anchoredEventId,toAudioEvents,planCollectionOnsetEdit,commitCollectionOnsetEdit} from '../../packages/xen-music/index.mjs';
import {validateReferenceGrid,validateReferenceCollection,createReferenceCollection,REFERENCE_COLLECTION_FORMAT,inverseProjectedBeat,snapRhythmicTime,snapCollectionTime,subtractBeats,addBeats,scaleBeats} from '../../packages/xen-rhythm/index.mjs';
import {deserializeWorkstation,serializeWorkstation} from './project-file.mjs';
import {deserializeAnchoredWorkstation,serializeAnchoredWorkstation} from './anchored-file.mjs';
export const RHYTHM_WORKSTATION_FORMAT='xen-workstation-v3';
export const COLLECTION_WORKSTATION_FORMAT='xen-workstation-v4';
export const isReferenceCollection=value=>value?.format===REFERENCE_COLLECTION_FORMAT;
export function validateDocumentRhythm(value){return isReferenceCollection(value)?validateReferenceCollection(value):validateReferenceGrid(value);}
export function asReferenceCollection(value){
 return isReferenceCollection(value)?validateReferenceCollection(value):createReferenceCollection(value?[{id:'main',grid:validateReferenceGrid(value)}]:[]);
}
const cache=new WeakMap();
export function realizedMusic(input){
 const p=validateAnchoredProject(input);if(!cache.has(p))cache.set(p,realizeAnchoredProject(p));return cache.get(p);
}
export function encodeRhythmDocument(doc){
 if(!doc.anchored)return serializeWorkstation(doc.music,doc.reference);
 if(!doc.rhythm)return serializeAnchoredWorkstation(doc.anchored,doc.reference);
 return JSON.stringify({format:isReferenceCollection(doc.rhythm)?COLLECTION_WORKSTATION_FORMAT:RHYTHM_WORKSTATION_FORMAT,music:doc.anchored,reference:doc.reference,rhythm:validateDocumentRhythm(doc.rhythm)});
}
export function decodeRhythmDocument(json){
 const raw=JSON.parse(json);
 if(raw?.format==='xen-workstation-v1'||raw?.format==='xen-music-v1')return deserializeWorkstation(json);
 if(raw?.format===RHYTHM_WORKSTATION_FORMAT||raw?.format===COLLECTION_WORKSTATION_FORMAT){
  if(Object.keys(raw).length!==4||!Object.hasOwn(raw,'reference')||!raw.rhythm||raw.music?.format!=='xen-music-v2')throw new TypeError('Invalid rhythmic workstation file.');
  const d=deserializeAnchoredWorkstation(JSON.stringify({format:'xen-workstation-v2',music:raw.music,reference:raw.reference}));
  if(!d.music.tempoMap)throw new RangeError('A rhythmic grid requires a tempo map.');
  return {music:realizedMusic(d.music),anchored:d.music,reference:d.reference,rhythm:raw.format===COLLECTION_WORKSTATION_FORMAT?validateReferenceCollection(raw.rhythm):validateReferenceGrid(raw.rhythm)};
 }
 const d=deserializeAnchoredWorkstation(json);
 return {music:realizedMusic(d.music),anchored:d.music,reference:d.reference,rhythm:null};
}
export function canonicalMusic(doc){return doc.anchored??upgradeLegacyProject(doc.music);}
export function withCanonicalMusic(doc,anchored,rhythm=doc.rhythm??null){
 const p=validateAnchoredProject(anchored),music=realizedMusic(p);
 if(rhythm&&!p.tempoMap)throw new RangeError('A rhythmic grid requires a tempo map.');
 toAudioEvents(music);return {...doc,music,anchored:p,rhythm:rhythm?validateDocumentRhythm(rhythm):null};
}
function ratio(a,b){const [an,ad]=a.split('/').map(BigInt),[bn,bd]=b.split('/').map(BigInt);return (an*bd)+'/'+(ad*bn);}
function coordinate(doc,seconds,snap,selection='all',guideBeats){
 const map=doc.anchored.tempoMap;
 if(snap&&doc.rhythm){
  // Use the exact guide captured by the gesture, including arithmetic
  // roundoff in reconstructing its release from start + duration.
  if(guideBeats){
   const exact=guideBeats.get(seconds);if(exact!==undefined)return exact;
   const close=[...guideBeats].filter(([s])=>Math.abs(s-seconds)<=Math.max(1,Math.abs(seconds))*Number.EPSILON*8);
   if(close.length===1)return close[0][1];
  }
  const g=isReferenceCollection(doc.rhythm)?snapCollectionTime(doc.rhythm,map,seconds,{selection}):snapRhythmicTime(doc.rhythm,map,seconds);
  if(g&&Math.abs(g.seconds-seconds)<=Math.max(1,Math.abs(seconds))*Number.EPSILON*8)return g.beat;
 }
 return inverseProjectedBeat(map,seconds);
}
// Preserve untouched events by identity; beat events retain exact offsets and
// durations on a move, and resize by a rational scale of every canonical knot.
export function reconcileCanvasEdit(doc,next,{snap=false,groupMove=false,newAnchor='seconds',selection='all',guideBeats,resizeSide}={}){
 if(!['seconds','beats'].includes(newAnchor))throw new RangeError('Unknown new event anchor.');
 if(!doc.anchored){if(newAnchor==='beats')throw new RangeError('A tempo map is required.');return {...doc,music:next};}
 if(next===doc.music)return doc;
 const originals=new Map(doc.music.events.map(e=>[e.id,e]));
 const source=new Map(doc.anchored.events.map(e=>[anchoredEventId(e),e]));
 const changed=next.events.filter(e=>originals.get(e.id)!==e);
 let sharedDelta=null;
 if(groupMove&&changed.length&&changed.every(e=>source.get(e.id)?.anchor==='beats')){
  const first=changed.reduce((a,e)=>originals.get(e.id).start<originals.get(a.id).start?e:a);
  if(first.start!==originals.get(first.id).start)sharedDelta=subtractBeats(coordinate(doc,first.start,snap,selection,guideBeats),source.get(first.id).startBeat);
 }
 const events=next.events.map(e=>{
  const old=originals.get(e.id),canonical=source.get(e.id);
  if(!canonical){
   const wrapped=createSecondsEvent(e);
   if(newAnchor==='seconds')return wrapped;
   const converted=anchorEventToBeats(wrapped,doc.anchored.tempoMap,{mode:'numerical'});
   if(!snap)return converted;
   const startBeat=coordinate(doc,e.start,true,selection,guideBeats),endBeat=coordinate(doc,e.start+e.duration,true,selection,guideBeats);
   const durationBeats=subtractBeats(endBeat,startBeat),factor=ratio(durationBeats,converted.durationBeats);
   return createBeatEvent({...converted,startBeat,durationBeats,pitchCurve:converted.pitchCurve.map(p=>({...p,offsetBeats:scaleBeats(p.offsetBeats,factor)}))});
  }
  if(canonical.anchor==='seconds')return old===e?canonical:createSecondsEvent(e);
  if(old===e)return canonical;
  const delta=e.pitchCurve[0].pitch-old.pitchCurve[0].pitch;
  if(e.pitchCurve.length!==old.pitchCurve.length||e.pitchCurve.some((p,i)=>Math.abs(p.pitch-old.pitchCurve[i].pitch-delta)>1e-8))
   throw new RangeError('Edit beat-anchored pitch knots in their native coordinate or explicitly convert to seconds.');
  const startBeat=sharedDelta!==null?addBeats(canonical.startBeat,sharedDelta):e.start===old.start?canonical.startBeat:coordinate(doc,e.start,snap,selection,guideBeats);
  // A left-edge resize fixes the original right edge in the native domain.
  // Do not invert its rounded seconds projection and lose its exact beat.
  const durationBeats=e.duration===old.duration&&resizeSide!=='left'?canonical.durationBeats:subtractBeats(resizeSide==='left'?addBeats(canonical.startBeat,canonical.durationBeats):coordinate(doc,e.start+e.duration,snap,selection,guideBeats),startBeat);
  const factor=ratio(durationBeats,canonical.durationBeats);
  return createBeatEvent({...canonical,startBeat,durationBeats,amplitude:e.amplitude,pitchCurve:canonical.pitchCurve.map(p=>({offsetBeats:scaleBeats(p.offsetBeats,factor),pitch:p.pitch+delta}))});
 });
 return withCanonicalMusic(doc,createAnchoredProject({tempoMap:doc.anchored.tempoMap,events}));
}

// A gesture prepares one complete document; its realized geometry is the
// preview. Commit consumes that exact candidate, not a second reconciliation.
const prepared=new WeakMap();
function preparedDocument(doc,next){
 const plan=Object.freeze({next});prepared.set(plan,doc);return plan;
}
export function prepareCanvasEdit(doc,next,options={}){
 return preparedDocument(doc,reconcileCanvasEdit(doc,next,options));
}
export function prepareCollectionMove(doc,ids,{targetSeconds,deltaCents=0,snap=false,selection='all',moveTime=true}={}){
 const p=doc.anchored;
 if(!p||!isReferenceCollection(doc.rhythm)||!Number.isFinite(deltaCents)||!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw new RangeError('Invalid collection move.');
 const set=new Set(ids),events=p.events.filter(e=>set.has(anchoredEventId(e)));
 if(events.length!==ids.length||events.some(e=>e.anchor!==events[0].anchor))throw new RangeError('Move requires a same-anchor group.');
 let moved=p;
 if(moveTime){
  const plan=planCollectionOnsetEdit(p,ids,doc.rhythm,{targetSeconds,snap,selection});
  moved=commitCollectionOnsetEdit(p,plan);
 }
 if(deltaCents!==0)moved=createAnchoredProject({tempoMap:p.tempoMap,events:moved.events.map(e=>{
  if(!set.has(anchoredEventId(e)))return e;
  return e.anchor==='beats'?createBeatEvent({...e,pitchCurve:e.pitchCurve.map(k=>({...k,pitch:k.pitch+deltaCents}))}):
    createSecondsEvent({...e.event,pitchCurve:e.event.pitchCurve.map(k=>({...k,pitch:k.pitch+deltaCents}))});
 })});
 return preparedDocument(doc,withCanonicalMusic(doc,moved));
}
export function commitPreparedCanvasEdit(doc,plan){
 if(prepared.get(plan)!==doc)throw new RangeError('Stale or invalid canvas edit.');
 return plan.next;
}

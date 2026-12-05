// B.03.5d.2: pure/headless complete document codec. No UI or recovery IO.
// The only authoritative music is the native contour project.
import * as math from '../../packages/xen-math/index.mjs';
import {createPitchContourProject,realizePitchContourProject,validatePitchDependencyProject,realizeNativePitchContour,
 isPitchAnchoredContour,reconstructPitchContour,createSecondsEvent,createBeatEvent,createAnchoredProject,
 encodePitchContext} from '../../packages/xen-music/index.mjs';
import {strictParseJSON,checkedJSON,record,reject,at,PERSISTENCE_LIMITS} from '../../packages/xen-music/strict-json.mjs';
import {validateReference,DEFAULT_REFERENCE} from './reference.mjs';
import {decodeRhythmDocument,canonicalMusic,validateDocumentRhythm,isReferenceCollection} from './rhythm-document.mjs';
import {serializeWorkstation} from './project-file.mjs';
import {serializeAnchoredWorkstation} from './anchored-file.mjs';
import {PITCH_WORKSTATION_FORMAT,PITCH_MUSIC_FORMAT,withParsedPitchWorkstationEnvelope} from './pitch-envelope.mjs';

const V5=PITCH_WORKSTATION_FORMAT;
const formats=['xen-workstation-v1','xen-workstation-v2','xen-workstation-v3','xen-workstation-v4'];
const docs=new WeakSet();
const freeze=Object.freeze;
export function assertPitchDocument(d){if(!docs.has(d))reject('TYPE','$','expected validated pitch document.');return d;}
export function createPitchDocument({project,reference=DEFAULT_REFERENCE,rhythm=null,preferredFormat=V5}={}){
 if(![V5,...formats].includes(preferredFormat))reject('VERSION','$.preferredFormat','unsupported save preference.');
 at('$.music',()=>validatePitchDependencyProject(project));
 const r=rhythm===null?null:at('$.rhythm',()=>validateDocumentRhythm(rhythm));
 if(r!==null&&project.tempoMap===null)reject('DEPENDENCY','$.rhythm','rhythm requires tempo map.');
 const result=freeze({project,reference:freeze(at('$.reference',()=>validateReference(reference))),rhythm:r,preferredFormat});
 docs.add(result);return result;
}
function anchorWire(a){
 return a.kind==='interval'?{kind:'interval',rootId:a.rootId,interval:math.intervalValueKey(a.interval)}:
 {kind:'degree',referenceId:a.position.referenceId,memberId:a.position.memberId,periodIndex:String(a.position.periodIndex)};
}
function wireEvent(e){
 const bound=isPitchAnchoredContour(e),n=bound||e.anchor==='beats'?e:e.event;
 const time=e.anchor==='seconds'?{kind:'seconds',start:n.start,duration:n.duration}:
  {kind:'beats',startBeat:n.startBeat,durationBeats:n.durationBeats};
 const offset=e.anchor==='seconds'?'offsetSeconds':'offsetBeats';
 const pitch=bound?{kind:'anchored',anchor:anchorWire(n.pitchAnchor),knotIndex:n.knotIndex,displacementCents:n.displacementCents,
  knots:n.offsets.map(k=>({[offset]:k[offset],cents:k.cents}))}:
  {kind:'absolute',knots:n.pitchCurve.map(k=>({[offset]:k[offset],pitch:k.pitch}))};
 return {id:n.id,time,amplitude:n.amplitude,pitch};
}
function nativeEvent(w,identity,context,path){
 const t=w.time,q=w.pitch,seconds=t.kind==='seconds',timing=seconds?{start:t.start,duration:t.duration}:{startBeat:t.startBeat,durationBeats:t.durationBeats};
 const base={id:w.id,amplitude:w.amplitude,...timing};
 if(q.kind==='anchored')return at(path,()=>reconstructPitchContour({anchor:t.kind,...base,pitchAnchor:identity,knotIndex:q.knotIndex,displacementCents:q.displacementCents,offsets:q.knots},context));
 return at(path,()=>seconds?createSecondsEvent({...base,pitchCurve:q.knots}):createBeatEvent({anchor:'beats',...base,pitchCurve:q.knots}));
}
function buildV5(raw){
 return withParsedPitchWorkstationEnvelope(raw,(wire,context,identities)=>{
  const events=wire.music.events.map((w,i)=>nativeEvent(w,identities[i],context,'$.music.events['+i+']'));
  const project=at('$.music',()=>createPitchContourProject({context,tempoMap:wire.music.tempoMap,events}));
  return createPitchDocument({project,reference:wire.reference,rhythm:wire.rhythm,preferredFormat:V5});
 });
}
// Preflight old fraction tokens before passing them to unchanged old loaders.
// Old formats may use noncanonical fractions; retain their accepted semantics.
function legacyPreflight(raw){
 let totalPoints=0;
 const visit=(x,path)=>{
  if(!x||typeof x!=='object')return;
  for(const [key,v] of Object.entries(x)){
   const p=path+'.'+key;
   if(['startBeat','durationBeats','offsetBeats','beat','bpm','startSeconds','period','origin'].includes(key)&&typeof v==='string')check(v,p);
   if(['steps','accents'].includes(key)&&Array.isArray(v))v.forEach((q,i)=>{if(typeof q==='string')check(q,p+'['+i+']');});
   if(key==='events'&&Array.isArray(v)&&v.length>16384)reject('LIMIT',p,'event count exceeded.');
   if(key==='pitchCurve'&&Array.isArray(v)){
    if(v.length>16384||(totalPoints+=v.length)>250000)reject('LIMIT',p,'native point count exceeded.');
   }
   visit(v,p);
  }
 };
 function check(s,path){
  if(s.length>2470||!/^[+-]?\d+(?:\/\d+)?$/.test(s))reject('RATIONAL',path,'invalid or oversized legacy rational.');
  for(const piece of s.split('/'))if((BigInt(piece)<0n?-BigInt(piece):BigInt(piece)).toString(2).length>PERSISTENCE_LIMITS.rationalBits)reject('LIMIT',path,'legacy rational bit limit exceeded.');
 }
 visit(raw,'$');
}
export function decodePitchDocument(input){
 const raw=strictParseJSON(input);
 if(raw?.format===V5)return buildV5(raw);
 const legacy=raw?.format;
 if(![...formats,'xen-music-v1','xen-music-v2'].includes(legacy))reject('VERSION','$.format','unsupported document format.');
 return at('$',()=>math.withRationalDocumentBudget(()=>{
  legacyPreflight(raw);
  const d=decodeRhythmDocument(JSON.stringify(raw)),native=canonicalMusic(d);
  const project=createPitchContourProject({tempoMap:native.tempoMap,events:native.events});
  return createPitchDocument({project,reference:d.reference,rhythm:d.rhythm??null,
   preferredFormat:legacy==='xen-music-v1'?formats[0]:legacy==='xen-music-v2'?formats[1]:legacy});
 }));
}
export function encodePitchDocument(doc){
 const d=assertPitchDocument(doc),p=d.project;
 const wire={format:V5,pitchContext:JSON.parse(encodePitchContext(p.context)),music:{format:PITCH_MUSIC_FORMAT,tempoMap:p.tempoMap,events:p.events.map(wireEvent)},rhythm:d.rhythm,reference:d.reference};
 const text=checkedJSON(wire);
 // Validate that our encoder emits a complete playable document within the
 // same budgets as the decoder. Native numeric/identity values are not inferred.
 decodePitchDocument(text);
 return text;
}
function legacyTarget(target){if(!formats.includes(target))reject('VERSION','$.target','unknown legacy export target.');return formats.indexOf(target)+1;}
export function analyzeLegacyExport(doc,target){
 const d=assertPitchDocument(doc),p=d.project,version=legacyTarget(target),context=p.context;
 const anchored=p.events.filter(isPitchAnchoredContour),beat=p.events.filter(e=>e.anchor==='beats');
 const incompatibleRhythm=version>=3&&(d.rhythm===null||isReferenceCollection(d.rhythm)!==(version===4));
 const report=freeze({target,detachedEvents:anchored.length,removedRoots:context?.roots.length??0,removedReferences:context?.collection.references.length??0,
  pitchContextOmitted:context!==null,
  removedNominalMembers:context?.collection.references.reduce((n,r)=>n+r.members.length,0)??0,
  flattenedBeatEvents:version===1?beat.length:0,tempoMapOmitted:version===1&&p.tempoMap!==null,
  rhythmOmitted:version<=2&&d.rhythm!==null,rhythmGridCountOmitted:version<=2&&d.rhythm!==null?(isReferenceCollection(d.rhythm)?d.rhythm.grids.length:1):0,
  incompatibleRhythm,retuneBehaviorLost:anchored.length>0});
 const losses=report.detachedEvents||context!==null||report.removedRoots||report.removedReferences||report.flattenedBeatEvents||report.tempoMapOmitted||report.rhythmOmitted;
 return freeze({...report,lossless:!losses&&!incompatibleRhythm,representable:!incompatibleRhythm});
}
// Export only a separate copy. A v3/v4 target requires a compatible existing
// rhythm structure; never guess which grid to retain or fabricate a grid ID.
export function exportLegacyCopy(doc,target,{flatten=false,warp={}}={}){
 const d=assertPitchDocument(doc),version=legacyTarget(target),report=analyzeLegacyExport(d,target);
 if(!report.representable)reject('EXPORT','$.rhythm','target requires matching existing rhythmic grid or collection.');
 if(!report.lossless&&flatten!==true)reject('EXPORT','$','lossy export requires explicit flatten:true.');
 const text=at('$',()=>math.withRationalDocumentBudget(()=>{
  const p=d.project;
  if(version===1)return serializeWorkstation(realizePitchContourProject(p,warp),d.reference);
  const native=createAnchoredProject({tempoMap:p.tempoMap,events:p.events.map(e=>realizeNativePitchContour(e,p.context))});
  if(version===2)return serializeAnchoredWorkstation(native,d.reference);
  return JSON.stringify({format:target,music:native,reference:d.reference,rhythm:d.rhythm});
 }));
 // Revalidate emitted legacy bytes using migration, including audio bounds.
 decodePitchDocument(text);
 return freeze({text,report:freeze({...report,warpToleranceCents:report.flattenedBeatEvents?(warp.maxErrorCents??.1):null,
  approximation:report.flattenedBeatEvents?'Seconds projection uses bounded existing tempo warp; native beat coordinates and tempo behavior are lost.':null})});
}
export function encodeWorkingPitchDocument(doc,{upgrade=false}={}){
 const d=assertPitchDocument(doc);
 if(d.preferredFormat===V5||upgrade===true)return encodePitchDocument(d);
 return exportLegacyCopy(d,d.preferredFormat).text;
}

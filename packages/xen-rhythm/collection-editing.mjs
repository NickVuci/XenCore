// Selective beat-domain reference collections projected through one tempo map.
import {addBeats,subtractBeats,compareBeats} from './temporal.mjs';
import {referencePhases,nearestReferenceGuide,MAX_REFERENCE_GUIDES} from './reference.mjs';
import {collectionSelectedLevels,collectionGuidesInRange,nearestCollectionGuide,validateReferenceCollection} from './collection.mjs';
import {validateTempoMap} from './tempo-map.mjs';
import {projectBeat,inverseProjectedBeat,exactBeatFromNumber} from './editing.mjs';
const freeze=Object.freeze;
function context(input,map,selection){
 const collection=validateReferenceCollection(input),tempoMap=validateTempoMap(map),sources=collectionSelectedLevels(collection,{selection}).map(s=>({...s,phases:referencePhases(s.grid,{levelIds:s.levelIds})}));
 return {collection,tempoMap,sources,selection:sources.flatMap(s=>s.levelIds.map(levelId=>({gridId:s.gridId,levelId})))};
}
function project(c,g){return freeze({...g,...projectBeat(c.tempoMap,g.beat)});}
function nearest(c,beat){return nearestCollectionGuide(c.collection,beat,{selection:c.selection});}
// Strict neighboring guide, using local phase indices rather than epsilon
// offsets or scanning a common cycle. Merge all contributors at the winner.
function adjacent(c,beat,direction){
 let best=null;
 for(const s of c.sources){
  const g=nearestReferenceGuide(s.grid,beat,{levelIds:s.levelIds,direction});
  let b=g.beat;
  if(b===beat){
   const i=s.phases.findIndex(p=>p.phase===g.phase),n=s.phases.length;
   if(i<0)throw Error('Missing reference phase.');
   const phase=s.phases[(i+(direction==='next'?1:n-1))%n].phase;
   let delta=subtractBeats(phase,g.phase);
   if(direction==='next'&&compareBeats(delta,0)<=0)delta=addBeats(delta,s.grid.period);
   if(direction==='previous'&&compareBeats(delta,0)>=0)delta=subtractBeats(delta,s.grid.period);
   b=addBeats(beat,delta);
  }
  if(best===null||(direction==='next'?compareBeats(b,best)<0:compareBeats(b,best)>0))best=b;
 }
 return best===null?null:project(c,nearest(c,best));
}
function ordered(a,b){if(!(a.seconds<b.seconds))throw new RangeError('Distinct reference beats collapse or reverse at projected precision.');}
// The inverse provides a seed, not authority for a rounded time boundary.
// Correct by strict neighbors, bounded explicitly; never silently skip guides.
function bracket(c,seconds){
 if(!c.sources.length)return [];
 let p=project(c,nearest(c,inverseProjectedBeat(c.tempoMap,seconds))),a=p,b=p;
 for(let i=0;;i++){
  if(i>8)throw new RangeError('Projected inverse exceeds reference correction limit.');
  if(p.seconds===seconds){a=b=p;break;}
  if(p.seconds<seconds){
   const n=adjacent(c,p.beat,'next');ordered(p,n);
   if(n.seconds>=seconds){a=n.seconds===seconds?n:p;b=n;break;}p=n;
  }else{
   const n=adjacent(c,p.beat,'previous');ordered(n,p);
   if(n.seconds<=seconds){a=n;b=n.seconds===seconds?n:p;break;}p=n;
  }
 }
 // Check exterior neighbors as well, including an exact numerical hit.
 ordered(adjacent(c,a.beat,'previous'),a);
 ordered(b,adjacent(c,b.beat,'next'));
 return a.beat===b.beat?[a]:[a,b];
}
export function projectCollectionGuides(input,map,start,end,{selection='all',maxGuides=4096,maxCandidates,maxMembers}={}){
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)throw new RangeError('Invalid projected collection range.');
 if(!Number.isSafeInteger(maxGuides)||maxGuides<1||maxGuides>MAX_REFERENCE_GUIDES)throw new RangeError('Invalid projected guide limit.');
 const c=context(input,map,selection);
 // Validate aggregate bounds even for an empty selection.
 if(!c.sources.length){collectionGuidesInRange(c.collection,0,0,{selection:c.selection,maxGuides,maxCandidates,maxMembers});return freeze([]);}
 const left=bracket(c,start)[0],right=bracket(c,end).at(-1);
 const guides=collectionGuidesInRange(c.collection,left.beat,right.beat,{selection:c.selection,maxGuides:Math.min(MAX_REFERENCE_GUIDES,maxGuides+2),maxCandidates,maxMembers});
 const out=[];let previous=null;
 for(const g of guides){
  const p=project(c,g);if(previous)ordered(previous,p);previous=p;
  if(p.seconds>=start&&p.seconds<=end)out.push(p);
 }
 if(out.length>maxGuides)throw new RangeError('Projected collection guide limit exceeded.');
 return freeze(out);
}
// Bounds constrain the query, not merely its original immediate brackets.
// Null is explicit absence (empty selector, or no eligible guide).
export function snapCollectionTime(input,map,seconds,{selection='all',direction='nearest',tie='earlier',minSeconds=-Infinity,maxSeconds=Infinity}={}){
 if(!Number.isFinite(seconds)||typeof minSeconds!=='number'||typeof maxSeconds!=='number'||!(minSeconds<=maxSeconds)||minSeconds===Infinity||maxSeconds===-Infinity||
   !['nearest','previous','next'].includes(direction)||!['earlier','later'].includes(tie))throw new RangeError('Invalid collection snap policy.');
 const c=context(input,map,selection);
 if(direction==='previous'&&seconds<minSeconds||direction==='next'&&seconds>maxSeconds)return null;
 const target=Math.max(minSeconds,Math.min(maxSeconds,seconds));
 const candidates=bracket(c,target).filter(p=>p.seconds>=minSeconds&&p.seconds<=maxSeconds&&(direction==='nearest'||(direction==='previous'?p.seconds<=seconds:p.seconds>=seconds)));
 if(!candidates.length)return null;
 // For eligible candidates, distance is measured from the ORIGINAL target.
 const s=exactBeatFromNumber(seconds),dist=p=>{const d=subtractBeats(p.exactSeconds,s);return d.startsWith('-')?d.slice(1):d;};
 candidates.sort((a,b)=>(a.exactSeconds!==null&&b.exactSeconds!==null?compareBeats(dist(a),dist(b)):Math.abs(a.seconds-seconds)-Math.abs(b.seconds-seconds))||(tie==='earlier'?compareBeats(a.beat,b.beat):compareBeats(b.beat,a.beat)));
 return candidates[0];
}

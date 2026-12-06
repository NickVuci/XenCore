// B.02.6a: independent recurring reference grids in one exact beat domain.
// No tempo, event, audio, or UI policy; no supercycle construction.
import {bigInt} from './integer.mjs';
import {canonicalBeat,compareBeats,subtractBeats,createRhythmCycle,locateBeat} from './temporal.mjs';
import {validateReferenceGrid,referencePhases,referenceGuidesInRange,nearestReferenceGuide,referenceSpansAt,MAX_REFERENCE_GUIDES} from './reference.mjs';

export const REFERENCE_COLLECTION_FORMAT='xen-rhythm-collection-v1';
export const MAX_REFERENCE_GRIDS=32, MAX_COLLECTION_CANDIDATES=65536, MAX_COLLECTION_MEMBERS=262144;
const cache=new WeakMap(),freeze=Object.freeze;
function record(value,keys){
 if(!value||typeof value!=='object'||Array.isArray(value)||![Object.prototype,null].includes(Object.getPrototypeOf(value))||
    Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))
  throw new TypeError('Invalid reference collection object.');
}
function validId(id){
 if(typeof id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(id))throw new TypeError('Invalid grid ID.');
}
export function createReferenceCollection(grids=[]){
 if(!Array.isArray(grids)||grids.length>MAX_REFERENCE_GRIDS)throw new RangeError('Too many reference grids.');
 const byId=new Map();
 const entries=Array.from(grids,entry=>{
  record(entry,['id','grid']);validId(entry.id);
  if(byId.has(entry.id))throw new RangeError('Duplicate grid ID.');
  const grid=validateReferenceGrid(entry.grid);
  const result=freeze({id:entry.id,grid});
  byId.set(entry.id,{entry:result,ids:['cycle',...grid.levels.map(l=>l.id)],root:createRhythmCycle([grid.period])});
  return result;
 });
 const collection=freeze({format:REFERENCE_COLLECTION_FORMAT,grids:freeze(entries)});
 cache.set(collection,byId);return collection;
}
export function validateReferenceCollection(input){
 if(cache.has(input))return input;
 record(input,['format','grids']);
 if(input.format!==REFERENCE_COLLECTION_FORMAT)throw new TypeError('Invalid reference collection version.');
 return createReferenceCollection(input.grids);
}
export function serializeReferenceCollection(input){return JSON.stringify(validateReferenceCollection(input));}
export function deserializeReferenceCollection(json){
 if(typeof json!=='string')throw new TypeError('Expected reference collection JSON text.');
 return validateReferenceCollection(JSON.parse(json));
}
// Replace an existing grid without reordering, or append a new stable ID.
export function withReferenceCollectionGrid(input,id,grid){
 const c=validateReferenceCollection(input);validId(id);const g=validateReferenceGrid(grid);
 const old=cache.get(c).get(id);
 if(old?.entry.grid===g)return c;
 return createReferenceCollection(old?c.grids.map(e=>e.id===id?{id,grid:g}:e):[...c.grids,{id,grid:g}]);
}
export function removeReferenceCollectionGrid(input,id){
 const c=validateReferenceCollection(input);validId(id);
 if(!cache.get(c).has(id))throw new RangeError('Unknown grid ID.');
 return createReferenceCollection(c.grids.filter(e=>e.id!==id));
}
// Selection is 'all' (default), 'none', or an array of exact qualified pairs.
// Empty array is none; order of the selection never changes result ordering.
function sources(input,selection='all'){
 const c=validateReferenceCollection(input),byId=cache.get(c);
 if(selection==='all')return [...byId.values()].map(s=>({...s,levelIds:s.ids}));
 if(selection==='none')return [];
 if(!Array.isArray(selection)||selection.length>MAX_REFERENCE_GRIDS*33)throw new RangeError('Invalid qualified selection.');
 const selected=new Map();
 for(const pair of selection){
  record(pair,['gridId','levelId']);
  const s=byId.get(pair.gridId);
  if(!s||!s.ids.includes(pair.levelId))throw new RangeError('Unknown qualified reference level.');
  if(!selected.has(pair.gridId))selected.set(pair.gridId,new Set());
  const set=selected.get(pair.gridId);
  if(set.has(pair.levelId))throw new RangeError('Duplicate qualified reference level.');
  set.add(pair.levelId);
 }
 return [...byId.values()].filter(s=>selected.has(s.entry.id)).map(s=>({...s,levelIds:s.ids.filter(id=>selected.get(s.entry.id).has(id))}));
}
// Shared, immutable selector resolution for other beat-domain algorithms.
export function collectionSelectedLevels(input,{selection='all'}={}){
 return freeze(sources(input,selection).map(s=>freeze({gridId:s.entry.id,grid:s.entry.grid,levelIds:freeze([...s.levelIds])})));
}
function limit(n,max,label){if(!Number.isSafeInteger(n)||n<1||n>max)throw new RangeError('Invalid '+label+' limit.');}
function qualified(s,g){
 return g.members.map(m=>freeze({gridId:s.entry.id,cycleIndex:g.cycleIndex,phase:g.phase,...m}));
}
function merge(map,s,g){
 if(!map.has(g.beat))map.set(g.beat,[]);
 map.get(g.beat).push(...qualified(s,g));
}
function merged(beat,members){return freeze({beat,members:freeze(members)});}
// Count exact guide positions AND contributing members before allocating range
// output. Prefix sums within one cycle plus signed cycle ordinals avoid
// traversing preceding cycles and avoid materializing a common period.
function boundary(s,phases,prefix,beat,strict){
 const p=locateBeat(s.root,beat,s.entry.grid.origin),cycle=BigInt(p.cycleIndex);
 let lo=0,hi=phases.length;
 while(lo<hi){
  const mid=(lo+hi)>>1,cmp=compareBeats(phases[mid].phase,p.phase);
  if(cmp<0||(strict&&cmp===0))lo=mid+1;else hi=mid;
 }
 return {guides:cycle*bigInt(phases.length)+bigInt(lo),members:cycle*prefix.at(-1)+prefix[lo]};
}
export function collectionGuidesInRange(input,start,end,{selection='all',maxGuides=4096,maxCandidates=MAX_COLLECTION_CANDIDATES,maxMembers=MAX_COLLECTION_MEMBERS}={}){
 const a=canonicalBeat(start),b=canonicalBeat(end);
 if(compareBeats(a,b)>0)throw new RangeError('Invalid collection range.');
 limit(maxGuides,MAX_REFERENCE_GUIDES,'guide');limit(maxCandidates,MAX_COLLECTION_CANDIDATES,'candidate');limit(maxMembers,MAX_COLLECTION_MEMBERS,'member');
 const selected=sources(input,selection),plans=[];
 let candidates=0n,members=0n;
 for(const s of selected){
  const phases=referencePhases(s.entry.grid,{levelIds:s.levelIds}),prefix=[0n];
  for(const p of phases)prefix.push(prefix.at(-1)+bigInt(p.members.length));
  const first=boundary(s,phases,prefix,a,false),last=boundary(s,phases,prefix,b,true);
  const count=last.guides-first.guides;
  candidates+=count;members+=last.members-first.members;
  if(candidates>bigInt(maxCandidates)||members>bigInt(maxMembers))throw new RangeError('Collection aggregate work limit exceeded.');
  plans.push({s,count});
 }
 const result=new Map();
 for(const {s,count} of plans){
  if(!count)continue;
  for(const g of referenceGuidesInRange(s.entry.grid,a,b,{levelIds:s.levelIds,maxGuides:Number(count)})){
   merge(result,s,g);
   if(result.size>maxGuides)throw new RangeError('Collection guide limit exceeded.');
  }
 }
 return freeze([...result].sort((a,b)=>compareBeats(a[0],b[0])).map(([beat,members])=>merged(beat,members)));
}
// Inclusive directions. One candidate per grid suffices: each grid uses the
// same distance and tie policy, then the globally best beat is selected.
// Preserve ALL contributors at that beat in canonical collection order.
export function nearestCollectionGuide(input,beat,{selection='all',direction='nearest',tie='earlier'}={}){
 if(!['nearest','previous','next'].includes(direction)||!['earlier','later'].includes(tie))throw new TypeError('Invalid collection query policy.');
 const target=canonicalBeat(beat),selected=sources(input,selection);
 let best=null,members=[];
 const distance=v=>compareBeats(v,target)<0?subtractBeats(target,v):subtractBeats(v,target);
 for(const s of selected){
  const g=nearestReferenceGuide(s.entry.grid,target,{levelIds:s.levelIds,direction,tie});
  const cmp=best===null?-1:direction==='previous'?compareBeats(best,g.beat):direction==='next'?compareBeats(g.beat,best):compareBeats(distance(g.beat),distance(best))||((tie==='earlier'?1:-1)*compareBeats(g.beat,best));
  if(best===null||cmp<0){best=g.beat;members=qualified(s,g);}
  else if(g.beat===best)members.push(...qualified(s,g));
 }
 return best===null?null:merged(best,members);
}
export function collectionSpansAt(input,beat,{selection='all'}={}){
 const target=canonicalBeat(beat);
 return freeze(sources(input,selection).flatMap(s=>referenceSpansAt(s.entry.grid,target,{levelIds:s.levelIds}).map(span=>freeze({gridId:s.entry.id,...span}))));
}

// Generate independent click events on the same elapsed-time axis as music.
// Clicks are never inserted into the musical project.
import {projectRhythmicGuides,evaluateRhythmValue,validateReferenceGrid,validateReferenceCollection,collectionSelectedLevels,projectCollectionGuides,MAX_REFERENCE_GRIDS,MAX_COLLECTION_MEMBERS} from '../xen-rhythm/index.mjs';
export function metronomeAudioEvents(grid,map,fromSeconds,endSeconds,{levelIds,gain=.10,duration=.035,frequencyHz=880,accentHz=1320,maxGuides=65536,voicePrefix='metronome:'}={}){
 if(!Number.isFinite(fromSeconds)||fromSeconds<0||!Number.isFinite(endSeconds)||endSeconds<fromSeconds||!Number.isFinite(gain)||gain<0||gain>1||!Number.isFinite(duration)||duration<=0||![frequencyHz,accentHz].every(f=>Number.isFinite(f)&&f>=15&&f<=16000))throw new RangeError('Invalid metronome configuration.');
 const g=validateReferenceGrid(grid),ids=levelIds??['cycle',...g.levels.filter(l=>l.role==='pulse').map(l=>l.id)];
 return projectRhythmicGuides(g,map,fromSeconds,endSeconds,{levelIds:ids,maxGuides}).filter(g=>g.seconds<endSeconds).map(g=>{
  const accented=g.members.some(m=>m.role==='cycle'||(m.accent!==null&&evaluateRhythmValue(m.accent)>1));
  const onsetAudioSeconds=g.seconds-fromSeconds,releaseAudioSeconds=Math.min(endSeconds-fromSeconds,onsetAudioSeconds+duration);
  if(!(releaseAudioSeconds>onsetAudioSeconds))throw new RangeError('Click collapses at numerical precision.');
  return {voiceId:voicePrefix+g.beat,onsetAudioSeconds,releaseAudioSeconds,gain,frequencyHz:accented?accentHz:frequencyHz};
 });
}

// Independent stream selectors and timbres, one projection and one shared
// capacity budget. A stream is a union of its qualified selected levels.
export function collectionMetronomeAudioEvents(input,map,fromSeconds,endSeconds,{streams,coincidence='merge',maxGuides=65536,maxCandidates,maxMembers,maxVoices=65536,maxMatches=MAX_COLLECTION_MEMBERS,voicePrefix='metronome:'}={}){
 if(!Number.isFinite(fromSeconds)||fromSeconds<0||!Number.isFinite(endSeconds)||endSeconds<fromSeconds||!['merge','separate'].includes(coincidence)||
 !Number.isSafeInteger(maxVoices)||maxVoices<1||maxVoices>65536||!Number.isSafeInteger(maxMatches)||maxMatches<1||maxMatches>MAX_COLLECTION_MEMBERS||typeof voicePrefix!=='string'||!voicePrefix)throw new RangeError('Invalid collection metronome configuration.');
 const c=validateReferenceCollection(input);
 // Omitted streams: one stream per grid, retaining cycle/pulse defaults.
 const raw=streams===undefined?c.grids.map(e=>({id:e.id,selection:[{gridId:e.id,levelId:'cycle'},...e.grid.levels.filter(l=>l.role==='pulse').map(l=>({gridId:e.id,levelId:l.id}))]})):streams;
 if(!Array.isArray(raw)||raw.length>MAX_REFERENCE_GRIDS)throw new RangeError('Invalid metronome stream count.');
 const ids=new Set(),byPair=new Map(),union=[];
 const key=(gridId,levelId)=>gridId+':'+levelId;
 const list=Array.from(raw,(s,index)=>{
  if(!s||typeof s!=='object'||Array.isArray(s)||Object.keys(s).some(k=>!['id','selection','gain','duration','frequencyHz','accentHz'].includes(k))||typeof s.id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(s.id)||ids.has(s.id)||!Object.hasOwn(s,'selection'))throw new TypeError('Invalid or duplicate metronome stream.');
  ids.add(s.id);
  const {gain=.10,duration=.035,frequencyHz=880,accentHz=1320}=s;
  if(!Number.isFinite(gain)||gain<0||gain>1||!Number.isFinite(duration)||duration<=0||![frequencyHz,accentHz].every(f=>Number.isFinite(f)&&f>=15&&f<=16000))throw new RangeError('Invalid metronome stream voice.');
  for(const g of collectionSelectedLevels(c,{selection:s.selection}))for(const levelId of g.levelIds){
   const k=key(g.gridId,levelId);
   if(!byPair.has(k)){byPair.set(k,[]);union.push({gridId:g.gridId,levelId});}
   byPair.get(k).push(index);
  }
  return {id:s.id,gain,duration,frequencyHz,accentHz};
 });
 const guides=projectCollectionGuides(c,map,fromSeconds,endSeconds,{selection:union,maxGuides,maxCandidates,maxMembers});
 const result=[];let matches=0,voiceCandidates=0;
 for(const g of guides){
  if(g.seconds>=endSeconds)continue;
  const active=new Map();
  for(const m of g.members){
   const accented=m.role==='cycle'||(m.accent!==null&&evaluateRhythmValue(m.accent)>1);
   for(const i of byPair.get(key(m.gridId,m.levelId))??[]){
    if(++matches>maxMatches)throw new RangeError('Metronome aggregate match limit exceeded.');
    active.set(i,(active.get(i)??false)||accented);
   }
  }
  voiceCandidates+=active.size;
  // Bound candidate voices before merge too; no silent dropping under load.
  if(voiceCandidates>maxVoices)throw new RangeError('Metronome aggregate voice limit exceeded.');
  let chosen=[...active].sort((a,b)=>a[0]-b[0]);
  // Merge policy: any accented stream wins over unaccented; otherwise
  // first declared stream wins. Its complete voice settings are used.
  if(coincidence==='merge'&&chosen.length)chosen=[chosen.find(v=>v[1])??chosen[0]];
  for(const [i,accented] of chosen){
   const s=list[i],onsetAudioSeconds=g.seconds-fromSeconds,releaseAudioSeconds=Math.min(endSeconds-fromSeconds,onsetAudioSeconds+s.duration);
   if(!(releaseAudioSeconds>onsetAudioSeconds))throw new RangeError('Click collapses at numerical precision.');
   result.push({voiceId:voicePrefix+(coincidence==='separate'?s.id+':':'')+g.beat,onsetAudioSeconds,releaseAudioSeconds,gain:s.gain,frequencyHz:accented?s.accentHz:s.frequencyHz});
  }
 }
 return result;
}

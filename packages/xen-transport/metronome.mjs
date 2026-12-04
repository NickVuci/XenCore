// Generate independent click events on the same elapsed-time axis as music.
// Clicks are never inserted into the musical project.
import {projectRhythmicGuides,evaluateRhythmValue,validateReferenceGrid} from '../xen-rhythm/index.mjs';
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

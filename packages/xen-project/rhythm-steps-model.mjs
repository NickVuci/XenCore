// A rhythm lane as a row of steps, each silent, played or accented. Pure model: no DOM, no IO, no sound.
// The steps are the lane's beats (its accent level), and the choices are that level's saved accents.
import * as r from '../xen-rhythm/index.mjs';
import {asReferenceCollection} from './rhythm-document.mjs';
import {planLevelAccents} from './rhythm-references-model.mjs';
import {accentLevel,readLane,planLane} from './rhythm-lanes-model.mjs';
const freeze=Object.freeze;
const number=beat=>{const [n,d]=r.canonicalBeat(beat).split('/').map(Number);return n/d;};

/**
 * The steps of one bar of a grid: `starts` (exact beats from the start of the bar) and `hits`
 * (0 silent, 1 played, 2 accented), with the bar's `period` and `origin`.
 */
export function laneSteps(grid){
 const level=accentLevel(grid);if(!level)return null;
 const starts=[];let at='0/1';
 for(const step of level.steps){starts.push(at);at=r.addBeats(at,step);}
 const hits=level.steps.map((_,i)=>{const a=level.accents?number(level.accents[i]):1;return a===0?0:a>1?2:1;});
 return freeze({levelId:level.id,period:r.canonicalBeat(grid.period),origin:r.canonicalBeat(grid.origin),starts:freeze(starts),hits:freeze(hits)});
}
/** `count` hits over `steps` steps, as evenly as they go and starting on the first: 3 in 8 is 3+3+2. */
export function spreadHits(count,steps){
 if(!Number.isSafeInteger(steps)||steps<1||steps>r.MAX_CYCLE_STEPS)throw new RangeError('Enter a whole number of steps.');
 if(!Number.isSafeInteger(count)||count<0||count>steps)throw new RangeError('Enter 0 to '+steps+' hits.');
 return Array.from({length:steps},(_,i)=>(i*count)%steps<count?1:0);
}
/** Set every step of a lane at once. Returns null for no change. */
export function planLaneHits(doc,id,hits){
 const grid=asReferenceCollection(doc.rhythm).grids.find(e=>e.id===id)?.grid,now=grid&&laneSteps(grid);
 if(!now)throw new RangeError('Unknown lane “'+id+'”.');
 if(!Array.isArray(hits)||hits.length!==now.hits.length||hits.some(h=>![0,1,2].includes(h)))throw new RangeError('Give 0, 1 or 2 for each of the '+now.hits.length+' steps.');
 if(hits.every((h,i)=>h===now.hits[i]))return null;
 return planLevelAccents(doc,id,now.levelId,hits.every(h=>h===1)?'':hits.join(','));
}
/** The sounding steps of a grid from beat `from` up to but not including `to`, as numbers for a player: [{beat, step, hit}]. */
export function laneHitsBetween(grid,from,to){
 const lane=laneSteps(grid);if(!lane||!(to>from))return [];
 const period=number(lane.period),origin=number(lane.origin),starts=lane.starts.map(number),out=[];
 for(let bar=Math.floor((from-origin)/period);origin+bar*period<to;bar++)starts.forEach((start,step)=>{
  const beat=origin+bar*period+start;
  if(lane.hits[step]&&beat>=from&&beat<to)out.push({beat,step,hit:lane.hits[step]});
 });
 return out;
}
/**
 * planLane, for the lane whose bar the others are measured against. Pulses that filled its bar fill the new one:
 * 3 in 4 becomes 3 in 5 when 4/4 becomes 5/4. Lanes with a bar of their own stay as they are.
 */
export function planBar(doc,id,patch,label){
 const plan=planLane(doc,id,patch,label);if(!plan)return null;
 const before=asReferenceCollection(doc.rhythm).grids.find(e=>e.id===id).grid,after=plan.command.rhythm.grids.find(e=>e.id===id).grid;
 if(before.period===after.period)return plan;
 let rhythm=plan.command.rhythm;
 for(const e of plan.command.rhythm.grids){
  if(e.id===id||e.grid.period!==before.period||readLane(e.grid)?.mode!=='span')continue;
  rhythm=planLane({...doc,rhythm},e.id,{period:after.period})?.command.rhythm??rhythm;
 }
 return freeze({...plan,command:freeze({...plan.command,rhythm})});
}

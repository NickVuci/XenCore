// Practising a piece on an instrument: which notes to play next, what each press was worth, and how it went. There are two
// ways. Step by step there is no clock: the notes that begin together are one step, and the next one is due as soon as this
// one is held. In time the piece runs, and a press counts for how far it is from its note. The rules come from the Compose
// Play game of the Temperament Explorer.
//
// Everything is in seconds. What a note is played with is its `key`: two notes with the same one are the same key, such as a
// step of the tuning. How it looks and sounds is an app's.
import {createEvent,pitchAt} from '../xen-music/index.mjs';
import {beatToSeconds,evaluateRhythmValue,projectRhythmicGuides,secondsToBeat} from '../xen-rhythm/index.mjs';
const freeze=Object.freeze;

/** How far from its note a press can be, either way. */
export const PRACTICE_WINDOWS=freeze({perfect:.04,great:.08,good:.13});
const POINTS=freeze({perfect:1,great:.75,good:.4,miss:0});
// Notes that begin this close are one step. The right key this near to its note is early or late, and no wrong note. A note is
// missed a little after its window, since a press takes a moment to arrive.
const TOGETHER=.03,NEAR=.4,SLACK=.05;
// What comes next is shown this long ahead. A long note is let go of early before this part of it.
const AHEAD=3,LONG=.5,KEPT=.6;
/** The grade for an accuracy from 0 to 1. */
export const practiceGrade=accuracy=>accuracy>=.9?'A':accuracy>=.8?'B':accuracy>=.7?'C':'D';

/**
 * A run through some notes, `{id,start,duration,key}` with a `voice` and a `bar` that they are counted by in the end. `mode` is
 * 'steps' or 'time', and `offset` is how late this player's presses always arrive.
 *
 * - `press(hold,key,at)` and `release(hold,at)` are a key that goes down and up again; `hold` tells one press from another. In
 *   time, `at` is the moment of the piece that was heard. `advance(at)` says that it is that late now.
 * - They return what happened, as `{kind,notes}` with the ids of notes, or null. Kinds are 'hit' with a `result` and an
 *   `offset`, 'step' when a step is complete, 'part' when some of it is, 'early', 'late', 'repeat', 'wrong' and 'miss'.
 * - `guide(at)` has the notes to play `now` and those that come `next`.
 * - `go(by)` moves some steps on or back, and `step` is the one that is due.
 * - `summary()` says how it went.
 */
export function createPractice(input,{mode='steps',offset=0,windows=PRACTICE_WINDOWS}={}){
 if(!['steps','time'].includes(mode))throw new RangeError('Practice: unknown mode.');
 const notes=[...input].sort((a,b)=>a.start-b.start).map(n=>({...n,result:null,offset:null})),steps=[];
 for(const n of notes){const last=steps.at(-1);if(last&&n.start-last.at<=TOGETHER)last.notes.push(n);else steps.push({at:n.start,notes:[n],result:null,slips:0});}
 const holds=new Map(),ids=list=>freeze(list.map(n=>n.id)),said=(kind,list,more={})=>freeze({kind,notes:ids(list),...more});
 let due=0,wrong=0,short=0,passed=0,streak=0,longest=0,finished=!notes.length,before=new Set();

 // ---- Step by step --------------------------------------------------------------
 /** The keys of the step that is due which nothing holds yet. */
 const missing=()=>{const down=new Set([...holds.values()].filter(h=>h.step===due).map(h=>h.key));return steps[due]?steps[due].notes.filter(n=>!down.has(n.key)):[];};
 /** A step is complete when all of its keys are down at once, freshly pressed, and no wrong one is. */
 function settle(){
  if(finished||missing().length||[...holds.values()].some(h=>h.wrong))return null;
  const step=steps[due];step.result=step.slips?'slip':'clean';for(const n of step.notes)n.result=step.result;
  streak=step.slips?0:streak+1;longest=Math.max(longest,streak);
  for(const h of holds.values())if(h.step===due)h.step=null;before=new Set(step.notes.map(n=>n.key));due++;finished=due===steps.length;
  return said('step',step.notes,{result:step.result});
 }
 function stepPress(hold,key){
  if(finished||holds.has(hold))return null;const own=steps[due].notes.filter(n=>n.key===key);
  // A key of the step before that bounces, or is tapped again, is neither right nor wrong.
  if(!own.length&&before.has(key)){holds.set(hold,{key,step:null});return said('repeat',[]);}
  holds.set(hold,{key,step:own.length?due:null,wrong:!own.length});
  if(!own.length){wrong++;steps[due].slips++;return said('wrong',[]);}
  return settle()??said('part',own);
 }

 // ---- In time -------------------------------------------------------------------
 function judge(n,result,by){n.result=result;n.offset=by;if(result==='miss')streak=0;else{streak++;longest=Math.max(longest,streak);}}
 function timePress(hold,key,at){
  if(holds.has(hold))return null;let best=null,near=null,again=null;
  for(const n of notes){
   if(n.start>at-offset+NEAR)break;if(n.key!==key)continue;const by=at-offset-n.start,far=Math.abs(by);if(far>NEAR)continue;
   if(n.result&&n.result!=='miss'){again??=n;continue;}
   // Notes are played in order, so a late press never takes the next note with the same key.
   if(!n.result&&far<=windows.good){best??={n,by};continue;}
   if(!near||far<Math.abs(near.by))near={n,by};
  }
  if(best){
   const far=Math.abs(best.by),result=far<=windows.perfect?'perfect':far<=windows.great?'great':'good',own=notes.filter(n=>n.key===key&&!n.result&&Math.abs(n.start-best.n.start)<=TOGETHER);
   for(const n of own)judge(n,result,n===best.n?best.by:null);holds.set(hold,{key,notes:own.filter(n=>n.duration>=LONG)});
   return said('hit',own,{result,offset:best.by});
  }
  holds.set(hold,{key,notes:[]});
  if(near)return said(near.by<0?'early':'late',[near.n],{offset:near.by});
  if(again)return said('repeat',[again]);
  wrong++;streak=0;return said('wrong',[]);
 }

 const press=(hold,key,at)=>mode==='steps'?stepPress(hold,key):timePress(hold,key,at);
 function release(hold,at){
  const held=holds.get(hold);if(!held)return null;holds.delete(hold);
  if(mode==='steps')return settle();
  const early=held.notes.filter(n=>at-offset<n.start+n.duration*KEPT);short+=early.length;return early.length?said('short',early):null;
 }
 function advance(at){
  if(mode==='steps')return [];const out=[];
  for(;passed<notes.length;passed++){const n=notes[passed];if(n.result)continue;if(at-offset-n.start<=windows.good+SLACK)break;judge(n,'miss',null);out.push(said('miss',[n]));}
  finished=notes.every(n=>n.result);return out;
 }
 function guide(at){
  if(mode==='steps')return freeze({now:ids(missing()),next:ids(steps[due+1]?.notes??[])});
  const open=notes.filter(n=>!n.result&&n.start<=at),next=steps.find(s=>s.at>at&&s.at-at<=AHEAD);return freeze({now:ids(open),next:ids(next?.notes.filter(n=>!n.result)??[])});
 }
 function go(by){
  if(mode!=='steps'||!steps.length)return;due=Math.max(0,Math.min(steps.length-1,due+by));finished=false;before=new Set();
  for(const h of holds.values()){h.step=null;h.wrong=false;}
  // What is still to come counts again. Steps that were passed over count as slips.
  steps.forEach((s,i)=>{if(i>=due){s.result=null;s.slips=0;}else s.result??='slip';for(const n of s.notes)n.result=s.result;});
 }
 function summary(){
  const timed=mode==='time',worth=n=>timed?POINTS[n.result]??0:n.result==='clean'?1:0,share=(list,extra=0)=>list.length+extra?list.reduce((sum,n)=>sum+worth(n),0)/(list.length+extra):1;
  const by=name=>{const groups=new Map();for(const n of notes)if(n[name]!==undefined)groups.set(n[name],[...groups.get(n[name])??[],n]);return freeze([...groups].map(([id,list])=>freeze({[name]:id,notes:list.length,accuracy:share(list)})));};
  const accuracy=timed?share(notes,wrong):steps.length?steps.filter(s=>s.result==='clean').length/steps.length:1,offsets=notes.filter(n=>n.offset!==null).map(n=>n.offset),mean=offsets.length?offsets.reduce((a,b)=>a+b,0)/offsets.length:0;
  const counts={};for(const kind of timed?Object.keys(POINTS):['clean','slip'])counts[kind]=(timed?notes:steps).filter(n=>n.result===kind).length;
  const bars=by('bar');
  return freeze({mode,notes:notes.length,steps:steps.length,accuracy,grade:practiceGrade(accuracy),counts:freeze(counts),wrong,short,longest,
   timing:freeze({count:offsets.length,mean,spread:offsets.length>1?Math.sqrt(offsets.reduce((sum,x)=>sum+(x-mean)**2,0)/(offsets.length-1)):0}),
   voices:by('voice'),bars,weakest:bars.filter(b=>b.accuracy<.9).sort((a,b)=>a.accuracy-b.accuracy||a.bar-b.bar)[0]??null});
 }
 return freeze({press,release,advance,guide,go,summary,
  get step(){return due;},get steps(){return steps.length;},get at(){return steps[Math.min(due,steps.length-1)]?.at??0;},get wrong(){return wrong;},get streak(){return streak;},get finished(){return finished;},
  get done(){return notes.filter(n=>n.result).length;},get total(){return notes.length;},
  /** What each note was worth so far, by its id. */
  get results(){return new Map(notes.filter(n=>n.result).map(n=>[n.id,n.result]));}});
}

/**
 * The part of a piece from one moment to another, at another speed, after a `lead` in which nothing sounds. Notes that begin
 * in it are in it, and end where it does. `toRun` and `toPiece` turn a moment of one into that of the other.
 */
export function practiceTake(events,{from=0,to=Infinity,speed=1,lead=0}={}){
 if(!(speed>0)||!(to>from)||!(lead>=0))throw new RangeError('Practice: nothing to play.');
 const toRun=t=>(t-from)/speed+lead,toPiece=t=>(t-lead)*speed+from;
 return freeze({toRun,toPiece,events:freeze(events.filter(e=>e.start>=from-1e-6&&e.start<to-1e-6).map(e=>{
  const kept=Math.min(e.duration,to-e.start),points=e.pitchCurve.filter(p=>p.offsetSeconds<kept||p.offsetSeconds===0);
  if(kept<e.duration&&e.pitchCurve.length>1)points.push({offsetSeconds:kept,pitch:pitchAt(e,kept)});else if(kept===e.duration&&points.length<e.pitchCurve.length)points.push(e.pitchCurve.at(-1));
  const duration=kept/speed;
  return createEvent({id:e.id,start:Math.max(0,toRun(e.start)),duration,amplitude:e.amplitude,pitchCurve:points.map((p,i)=>({offsetSeconds:i&&p.offsetSeconds===kept?duration:p.offsetSeconds/speed,pitch:p.pitch}))});
 }))});
}

/**
 * What to count along with: `beats` are `{at,accent}` in the part of the piece, `bars` are `{bar,start,end}` that it touches,
 * and `count` are the beats of about a bar before it, to begin with. `grid` is the rhythm that says where bars are. Without
 * one a bar has four beats, and without a tempo there are four of six tenths of a second.
 */
export function practiceBeats({tempoMap=null,grid=null,from=0,to=0}={}){
 if(!tempoMap)return freeze({beats:freeze([]),bars:freeze([]),count:freeze([4,3,2,1].map(n=>freeze({at:from-n*.6,accent:n===4})))});
 const size=grid?evaluateRhythmValue(grid.period):4,origin=grid?evaluateRhythmValue(grid.origin):0,time=beat=>beatToSeconds(tempoMap,beat);
 const nth=t=>Math.floor((secondsToBeat(tempoMap,t)-origin)/size+1e-6),first=Math.max(0,nth(from)),last=Math.max(first,nth(Math.max(from,to-1e-4)));
 const bars=Array.from({length:last-first+1},(_,i)=>freeze({bar:first+i+1,start:time(origin+(first+i)*size),end:time(origin+(first+i+1)*size)}));
 const between=(a,b)=>grid?projectRhythmicGuides(grid,tempoMap,Math.max(0,a),b,{levelIds:['cycle',...grid.levels.filter(l=>l.role==='pulse').map(l=>l.id)],maxGuides:65536}).filter(g=>g.seconds>=a-1e-6&&g.seconds<b-1e-6).map(g=>({at:g.seconds,accent:g.members.some(m=>m.role==='cycle')}))
  :Array.from({length:Math.max(0,Math.ceil(secondsToBeat(tempoMap,b)-1e-6)-Math.ceil(secondsToBeat(tempoMap,Math.max(0,a))-1e-6))},(_,i)=>{const beat=Math.ceil(secondsToBeat(tempoMap,Math.max(0,a))-1e-6)+i;return {at:time(beat),accent:beat%size===0};});
 const beats=between(from,to),{start,end}=bars[0],long=end-start,pattern=between(start,end),count=[];
 // The bar that it begins in, before it begins, after the same bar once more.
 for(let back=0;count.length<3&&back<4;back++)count.unshift(...pattern.map(b=>({...b,at:b.at-back*long})).filter(b=>b.at<from-1e-6&&b.at>=from-(back||1)*long-1e-6&&!count.some(c=>Math.abs(c.at-b.at)<1e-6)));
 return freeze({beats:freeze(beats.map(freeze)),bars:freeze(bars),count:freeze(count.map(freeze))});
}

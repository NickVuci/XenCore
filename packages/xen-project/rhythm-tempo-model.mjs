// Editing the tempo map (B.07.4): table rows, points and dragging. No DOM, no IO.
// The project's single canonical tempo map stays owned by Xen Rhythm: every
// edit here produces a complete candidate map with createTempoMap and is
// committed as the existing {kind:'tempo'} command. Points that the user did
// not touch keep their exact strings, so they stay byte-identical.
import {createTempoMap,validateTempoMap,serializeTempoMap,beatToSeconds,tempoAtBeat,
 evaluateRhythmValue,canonicalBeat,TEMPO_INTERPOLATIONS,MAX_TEMPO_POINTS} from '../xen-rhythm/index.mjs';
import {exactNumberText,formatExact} from './rhythm-rail-model.mjs';
const freeze=Object.freeze;
/** B07-D07 gesture rationalisation: beats to 1/48, BPM to 0.01. */
export const BEAT_GRID=48,BPM_GRID=100;
export const DEFAULT_ROWS=freeze([freeze({beat:'0',bpm:'120',interpolation:'step'})]);

// ---- Exact text ------------------------------------------------------------
/** Signed exact integer, fraction or terminating decimal → canonical fraction string. */
export function canonicalSignedText(text,label='Value'){
 if(typeof text!=='string')throw new RangeError(label+': enter a number.');
 const t=text.trim(),m=/^([+-]?)(.*)$/.exec(t),sign=m[1]==='-'?'-':'';
 let body;
 try{body=exactNumberText(m[2]);}catch{throw new RangeError(label+': enter an exact number such as 2, -1/3 or 1.5.');}
 return canonicalBeat(sign+body);
}
function positiveText(text,label){
 let v;try{v=canonicalBeat(exactNumberText(text));}catch{throw new RangeError(label+': enter a positive number such as 120, 120.5 or 241/2.');}
 if(v.startsWith('0/'))throw new RangeError(label+' must be greater than zero.');
 return v;
}

// ---- Table rows <-> canonical map ------------------------------------------
/** Display rows for a map: compact exact numbers (120, 120.5, 1/3). */
export function tempoRows(map){
 if(!map)return DEFAULT_ROWS;
 return freeze(validateTempoMap(map).points.map(p=>freeze({beat:formatExact(p.beat),bpm:formatExact(p.bpm),interpolation:p.interpolation})));
}
export function tempoStartText(map){return map?formatExact(validateTempoMap(map).startSeconds):'0';}
/**
 * Build the canonical map from table rows. Errors name the row. The map must
 * also be numerically usable at the workstation boundary, exactly like the
 * exact-text editor (parseTempoEditor), so the two editors accept the same maps.
 */
export function tempoMapFromRows(start,rows){
 if(!Array.isArray(rows)||!rows.length||rows.length>MAX_TEMPO_POINTS)throw new RangeError('Enter 1–'+MAX_TEMPO_POINTS+' tempo points.');
 const startSeconds=canonicalSignedText(start,'Start seconds');
 const points=rows.map((r,i)=>{
  const at='Row '+(i+1)+' ';
  if(!TEMPO_INTERPOLATIONS.includes(r.interpolation))throw new RangeError(at+'curve must be step, linear-bpm or linear-period.');
  return {beat:canonicalSignedText(r.beat,at+'beat'),bpm:positiveText(r.bpm,at+'♩'),interpolation:r.interpolation};
 });
 for(let i=1;i<points.length;i++)if(compare(points[i].beat,points[i-1].beat)<=0)
  throw new RangeError('Row '+(i+1)+' beat must be later than row '+i+'.');
 if(points.at(-1).interpolation!=='step')throw new RangeError('The last row holds its tempo, so its curve must be step.');
 const map=createTempoMap({startSeconds,points});
 beatToSeconds(map,evaluateRhythmValue(map.points[0].beat));
 return map;
}
function compare(a,b){const [an,ad]=a.split('/').map(BigInt),[bn,bd]=b.split('/').map(BigInt),d=an*bd-bn*ad;return d<0n?-1:d>0n?1:0;}
export function sameTempoMap(a,b){return a===b||!!a&&!!b&&serializeTempoMap(a)===serializeTempoMap(b);}
/** One undoable {kind:'tempo'} edit, or null when canonically identical (no history). */
export function planTempoMap(doc,map,label='Set tempo map'){
 if(sameTempoMap(doc.project.tempoMap,map))return null;
 return freeze({command:freeze({kind:'tempo',tempoMap:map}),label,confirm:null});
}

// ---- Point operations on a canonical map ------------------------------------
const spec=(map,points)=>({startSeconds:map.startSeconds,points});
const exactPoints=map=>validateTempoMap(map).points.map(p=>({beat:p.beat,bpm:p.bpm,interpolation:p.interpolation}));
/**
 * Insert a point at an exact beat. Tempo defaults to the tempo there (rounded
 * to 0.01); the new point continues the curve of the segment it splits, and a
 * point after the last one holds (step). Throws if a point is already there.
 */
export function insertTempoPoint(map,beat,{bpm,interpolation}={}){
 const pts=exactPoints(map),b=canonicalBeat(beat);
 if(pts.some(p=>compare(p.beat,b)===0))throw new RangeError('There is already a tempo point at beat '+formatExact(b)+'.');
 let i=pts.findIndex(p=>compare(p.beat,b)>0);if(i<0)i=pts.length;
 const inherit=i===0?pts[0].interpolation:i===pts.length?'step':pts[i-1].interpolation;
 const value=bpm??tempoAt(map,b);
 pts.splice(i,0,{beat:b,bpm:canonicalBeat(value),interpolation:interpolation??inherit});
 return createTempoMap(spec(map,pts));
}
/**
 * Tempo at an exact beat as an exact string: the held value itself inside a
 * step or constant segment, otherwise the ramp's tempo rounded to 0.01.
 */
export function tempoAt(map,beat){
 const m=validateTempoMap(map),b=canonicalBeat(beat);
 let i=-1;for(let k=0;k<m.points.length&&compare(m.points[k].beat,b)<=0;k++)i=k;
 const p=m.points[Math.max(0,i)],next=m.points[i+1];
 if(i<0||!next||p.interpolation==='step'||p.bpm===next.bpm)return p.bpm;
 return rationaliseBpm(tempoAtBeat(m,evaluateRhythmValue(b)));
}
/**
 * Delete a non-first point. The first point anchors Start seconds, so it can
 * only be moved in tempo. If the last point is deleted, the new last point
 * becomes step (the map's own rule) — the only other value that changes.
 */
export function removeTempoPoint(map,index){
 const pts=exactPoints(map);
 if(!Number.isSafeInteger(index)||index<1||index>=pts.length)throw new RangeError('The first tempo point anchors Start seconds and cannot be deleted.');
 pts.splice(index,1);
 if(pts.at(-1).interpolation!=='step')pts[pts.length-1]={...pts.at(-1),interpolation:'step'};
 return createTempoMap(spec(map,pts));
}
/** Move one point to an exact beat and/or BPM; the first point keeps its beat. */
export function moveTempoPoint(map,index,{beat,bpm}){
 const pts=exactPoints(map);
 if(!Number.isSafeInteger(index)||index<0||index>=pts.length)throw new RangeError('Unknown tempo point.');
 const p={...pts[index]};
 if(beat!==undefined&&index>0)p.beat=canonicalBeat(beat);
 if(bpm!==undefined)p.bpm=canonicalBeat(bpm);
 pts[index]=p;
 if(index>0&&compare(p.beat,pts[index-1].beat)<=0||index<pts.length-1&&compare(p.beat,pts[index+1].beat)>=0)throw new RangeError('A tempo point must stay between its neighbours.');
 return createTempoMap(spec(map,pts));
}

// ---- Gesture rationalisation (B07-D07) --------------------------------------
function nearest(x,grid){
 if(!Number.isFinite(x))throw new RangeError('Position is not a finite number.');
 const k=Math.round(x*grid);if(!Number.isSafeInteger(k))throw new RangeError('Position is outside the editable range.');
 return canonicalBeat(k+'/'+grid);
}
export function rationaliseBeat(x){return nearest(x,BEAT_GRID);}
export function rationaliseBpm(x){const v=nearest(x,BPM_GRID);if(v.startsWith('-')||v.startsWith('0/'))return canonicalBeat('1/'+BPM_GRID);return v;}
/**
 * Candidate exact beat for dragging point `index` to numeric beat `x`, kept
 * strictly between its neighbours. `snapped` (an exact beat from the active
 * snap target) wins when it is admissible. Returns null if no 1/48 position fits.
 */
export function dragTempoPoint(map,index,x,snapped=null){
 const pts=validateTempoMap(map).points;
 if(index===0)return pts[0].beat;
 const lo=pts[index-1].beat,hi=pts[index+1]?.beat??null;
 const inside=b=>compare(b,lo)>0&&(hi===null||compare(b,hi)<0);
 if(snapped!==null&&inside(canonicalBeat(snapped)))return canonicalBeat(snapped);
 const loN=evaluateRhythmValue(lo),hiN=hi===null?Infinity:evaluateRhythmValue(hi);
 const clamped=Math.min(Math.max(x,loN),hiN),k=Math.round(clamped*BEAT_GRID);
 for(const c of [k,k+1,k-1]){const b=canonicalBeat(c+'/'+BEAT_GRID);if(inside(b))return b;}
 return null;
}

// ---- What a tempo change moves ----------------------------------------------
const knotsOf=e=>e.pitchCurve??e.offsets??[];
function beatTimes(map,e){
 const start=evaluateRhythmValue(e.startBeat),out=[beatToSeconds(map,start),beatToSeconds(map,start+evaluateRhythmValue(e.durationBeats))];
 for(const k of knotsOf(e))if(typeof k.offsetBeats==='string')out.push(beatToSeconds(map,start+evaluateRhythmValue(k.offsetBeats)));
 return out;
}
/**
 * Timing consequence of replacing `before` with `after` for an anchored
 * project: beat-anchored events whose start, end or any knot moves, and
 * seconds-anchored events (which never move).
 */
export function tempoChangeCounts(project,before,after){
 let beats=0,moved=0,seconds=0,unknown=0;
 for(const e of project.events){
  if(e.anchor!=='beats'){seconds++;continue;}
  beats++;
  if(!before){moved++;continue;}
  try{const a=beatTimes(before,e),b=beatTimes(after,e);if(a.some((t,i)=>Math.abs(t-b[i])>1e-9*Math.max(1,Math.abs(t))))moved++;}
  catch{unknown++;}
 }
 return freeze({beats,moved,seconds,unknown});
}

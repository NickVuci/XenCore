// Projection is a read-only boundary between exact guides and elapsed seconds.
import {canonicalBeat,compareBeats,evaluateRhythmValue} from './temporal.mjs';
import {validateReferenceGrid,referenceGuidesInRange,nearestReferenceGuide} from './reference.mjs';
import {validateTempoMap,beatToSecondsExact,secondsToBeatExact,beatToSeconds,secondsToBeat} from './tempo-map.mjs';
import {BigRational} from '../xen-math/index.mjs';
export function exactBeatFromNumber(n){
 if(typeof n!=='number'||!Number.isFinite(n))throw new RangeError('Expected finite numerical coordinate.');
 if(n===0)return '0/1';
 const v=new DataView(new ArrayBuffer(8));v.setFloat64(0,n);const b=v.getBigUint64(0),e=Number((b>>52n)&2047n);
 let m=b&((1n<<52n)-1n);if(e)m|=1n<<52n;if(b>>63n)m=-m;
 const shift=(e?e-1023:-1022)-52;
 return BigRational.from(shift>=0?m<<BigInt(shift):m,shift>=0?1n:1n<<BigInt(-shift)).toFractionString();
}
function affine(m){return m.points.every((p,i)=>!m.points[i+1]||p.interpolation==='step'||p.bpm===m.points[i+1].bpm);}
export function projectBeat(map,beat){
 const m=validateTempoMap(map),b=canonicalBeat(beat);
 const exactSeconds=affine(m)?beatToSecondsExact(m,b):null;
 const seconds=exactSeconds===null?beatToSeconds(m,evaluateRhythmValue(b)):evaluateRhythmValue(exactSeconds);
 if(!Number.isFinite(seconds))throw new RangeError('Guide cannot be projected at numerical precision.');
 return Object.freeze({beat:b,seconds,exactSeconds});
}
export function inverseProjectedBeat(map,seconds){
 const m=validateTempoMap(map),s=exactBeatFromNumber(seconds);
 return affine(m)?secondsToBeatExact(m,s):exactBeatFromNumber(secondsToBeat(m,seconds));
}
function projected(m,g){return Object.freeze({...g,...projectBeat(m,g.beat)});}
export function projectRhythmicGuides(grid,map,start,end,{levelIds,maxGuides=4096}={}){
 const g=validateReferenceGrid(grid),m=validateTempoMap(map);
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<start)throw new RangeError('Invalid seconds range.');
 // Include the bracketing guides before filtering, including rounding at boundaries.
 const a=nearestReferenceGuide(g,inverseProjectedBeat(m,start),{levelIds,direction:'previous'});
 const b=nearestReferenceGuide(g,inverseProjectedBeat(m,end),{levelIds,direction:'next'});
 const all=referenceGuidesInRange(g,a.beat,b.beat,{levelIds,maxGuides:Math.min(65536,maxGuides+2)});
 if(!Number.isSafeInteger(maxGuides)||maxGuides<1||maxGuides>65536)throw new RangeError('Invalid guide limit.');
 const out=[];let last=-Infinity;
 for(const v of all){
  const p=projected(m,v);if(p.seconds<=last)throw new RangeError('Projected guides collapse at numerical precision.');
  last=p.seconds;if(p.seconds>=start&&p.seconds<=end)out.push(p);
 }
 if(out.length>maxGuides)throw new RangeError('Projected guide limit exceeded.');
 return Object.freeze(out);
}
export function snapRhythmicTime(grid,map,seconds,{levelIds,direction='nearest',tie='earlier',minSeconds=-Infinity,maxSeconds=Infinity}={}){
 if(!['nearest','previous','next'].includes(direction)||!['earlier','later'].includes(tie)||!Number.isFinite(seconds)||!(minSeconds<=maxSeconds))throw new RangeError('Invalid snap policy.');
 const g=validateReferenceGrid(grid),m=validateTempoMap(map),b=inverseProjectedBeat(m,seconds);
 const candidates=['previous','next'].map(direction=>projected(m,nearestReferenceGuide(g,b,{levelIds,direction})));
 if(candidates[0].beat!==candidates[1].beat&&candidates[0].seconds>=candidates[1].seconds)throw new RangeError('Projected guides collapse.');
 // Boundaries are explicit; never clip to a non-guide.
 const valid=candidates.filter(p=>p.seconds>=minSeconds&&p.seconds<=maxSeconds&&(direction==='nearest'||(direction==='previous'?p.seconds<=seconds:p.seconds>=seconds)));
 if(!valid.length)throw new RangeError('No eligible bracketing guide.');
 valid.sort((a,b)=>Math.abs(a.seconds-seconds)-Math.abs(b.seconds-seconds)||(tie==='earlier'?compareBeats(a.beat,b.beat):compareBeats(b.beat,a.beat)));
 return valid[0];
}

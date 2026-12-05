// B.02.4 — explicitly anchored musical events; legacy seconds model unchanged.
import {createEvent,createProject,validateProject,MAX_POINTS,MAX_EVENTS,pitchAt} from './model.mjs';
import {toAudioEvents} from './audio-events.mjs';
import {canonicalBeat,addBeats,subtractBeats,scaleBeats,compareBeats,evaluateRhythmValue,validateTempoMap,beatToSecondsExact,secondsToBeatExact,beatToSeconds,secondsToBeat,tempoAtBeat} from '../xen-rhythm/index.mjs';
import {BigRational,interpolatePitch} from '../xen-math/index.mjs';
export const ANCHORED_PROJECT_FORMAT='xen-music-v2';
export const DEFAULT_WARP_ERROR_CENTS=.1, MAX_REALIZED_POINTS=250000;
const beatsCache=new WeakSet(),secondsCache=new WeakSet(),projects=new WeakSet();
const ZERO='0/1';
function fields(o,keys,label){
 if(!o||typeof o!=='object'||Array.isArray(o)||![Object.prototype,null].includes(Object.getPrototypeOf(o))||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))throw new TypeError('Invalid '+label+' fields.');
}
function finite(v,label){if(typeof v!=='number'||!Number.isFinite(v))throw new RangeError(label+' must be finite.');return v===0?0:v;}
function rat(v){const [n,d]=canonicalBeat(v).split('/');return BigRational.from(BigInt(n),BigInt(d));}
function div(a,b){return rat(a).div(rat(b)).toFractionString();}
const num=evaluateRhythmValue;
// Convert the actual IEEE-754 value, not its rounded decimal spelling.
// Used when explicitly converting a legacy numerical coordinate to a rational.
export function numberToExactTime(value){
 finite(value,'Time');if(value===0)return ZERO;
 const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,value);
 const bits=view.getBigUint64(0),exp=Number((bits>>52n)&2047n);
 let significand=bits&((1n<<52n)-1n);
 if(exp!==0)significand|=1n<<52n;
 if(bits>>63n)significand=-significand;
 const shift=(exp===0?-1022:exp-1023)-52;
 return BigRational.from(shift>=0?significand<<BigInt(shift):significand,shift>=0?1n:1n<<BigInt(-shift)).toFractionString();
}
export function createSecondsEvent(event){
 const result=Object.freeze({anchor:'seconds',event:createEvent(event)});
 secondsCache.add(result);return result;
}
export function createBeatEvent(input){
 if(beatsCache.has(input))return input;
 fields(input,['anchor','id','startBeat','durationBeats','amplitude','pitchCurve'],'beat event');
 if(input.anchor!=='beats')throw new TypeError('Expected beats anchor.');
 const startBeat=canonicalBeat(input.startBeat),durationBeats=canonicalBeat(input.durationBeats);
 if(compareBeats(durationBeats,0)<=0)throw new RangeError('Beat duration must be positive.');
 if(!Array.isArray(input.pitchCurve)||!input.pitchCurve.length||input.pitchCurve.length>MAX_POINTS)throw new RangeError('Invalid beat pitch curve length.');
 let prior=null;
 const pitchCurve=Object.freeze(Array.from(input.pitchCurve,(p,i)=>{
  fields(p,['offsetBeats','pitch'],'beat pitch point');
  const offsetBeats=canonicalBeat(p.offsetBeats);
  if((i===0&&offsetBeats!==ZERO)||(prior!==null&&compareBeats(offsetBeats,prior)<=0)||compareBeats(offsetBeats,durationBeats)>0)throw new RangeError('Beat curve must start at zero, increase and remain within duration.');
  prior=offsetBeats;
  return Object.freeze({offsetBeats,pitch:finite(p.pitch,'Pitch')});
 }));
 // Reuse legacy validation for IDs, amplitude and representable absolute pitch;
 // synthetic integer offsets here have no temporal meaning.
 const check=createEvent({id:input.id,start:0,duration:pitchCurve.length,amplitude:input.amplitude,pitchCurve:pitchCurve.map((p,i)=>({offsetSeconds:i,pitch:p.pitch}))});
 const result=Object.freeze({anchor:'beats',id:check.id,startBeat,durationBeats,amplitude:check.amplitude,pitchCurve});
 beatsCache.add(result);return result;
}
export function validateAnchoredEvent(e){
 if(beatsCache.has(e)||secondsCache.has(e))return e;
 if(e?.anchor==='seconds'){fields(e,['anchor','event'],'seconds event');return createSecondsEvent(e.event);}
 return createBeatEvent(e);
}
const eventId=e=>e.anchor==='seconds'?e.event.id:e.id;
export function createAnchoredProject(spec={}){
 if(!spec||typeof spec!=='object'||Array.isArray(spec)||Object.keys(spec).some(k=>!['tempoMap','events'].includes(k)))throw new TypeError('Invalid anchored project specification.');
 const {tempoMap=null,events=[]}=spec;
 if(!Array.isArray(events)||events.length>MAX_EVENTS)throw new RangeError('Invalid anchored event list.');
 const map=tempoMap===null?null:validateTempoMap(tempoMap),ids=new Set();
 let count=0;
 const normalized=Object.freeze(Array.from(events,e=>{
  const event=validateAnchoredEvent(e),id=eventId(event);
  if(ids.has(id))throw new Error('Duplicate event id: '+id);ids.add(id);
  if(event.anchor==='beats'&&!map)throw new RangeError('Beat events require a tempo map.');
  count+=(event.anchor==='seconds'?event.event:event).pitchCurve.length;
  if(count>MAX_REALIZED_POINTS)throw new RangeError('Anchored project point limit exceeded.');
  return event;
 }));
 const result=Object.freeze({format:ANCHORED_PROJECT_FORMAT,tempoMap:map,events:normalized});projects.add(result);return result;
}
export function upgradeLegacyProject(project,{tempoMap=null}={}){
 return createAnchoredProject({tempoMap,events:validateProject(project).events.map(createSecondsEvent)});
}
export function validateAnchoredProject(p){
 if(projects.has(p))return p;
 if(p?.format==='xen-music-v1')return upgradeLegacyProject(p);
 fields(p,['format','tempoMap','events'],'anchored project');
 if(p.format!==ANCHORED_PROJECT_FORMAT||!Array.isArray(p.events))throw new TypeError('Unsupported anchored project version.');
 for(const e of p.events)if(e?.anchor==='beats'){
  if(typeof e.startBeat!=='string'||typeof e.durationBeats!=='string'||!Array.isArray(e.pitchCurve)||Array.from(e.pitchCurve).some(v=>typeof v?.offsetBeats!=='string'))throw new TypeError('Serialized beat coordinates must be exact strings.');
 }
 return createAnchoredProject({tempoMap:p.tempoMap,events:p.events});
}
export function serializeAnchoredProject(p){return JSON.stringify(validateAnchoredProject(p));}
export function deserializeAnchoredProject(json){if(typeof json!=='string')throw new TypeError('Expected project JSON text.');return validateAnchoredProject(JSON.parse(json));}
export function withProjectTempo(p,tempoMap){
 const project=validateAnchoredProject(p),map=tempoMap===null?null:validateTempoMap(tempoMap);
 if(map===project.tempoMap)return project;
 return createAnchoredProject({tempoMap:map,events:project.events});
}
export function replaceAnchoredEvent(p,id,replacement){
 const project=validateAnchoredProject(p),e=validateAnchoredEvent(replacement);
 if(eventId(e)!==id||!project.events.some(v=>eventId(v)===id))throw new Error('Replacement must retain a known event ID.');
 if(project.events.find(v=>eventId(v)===id)===e)return project;
 return createAnchoredProject({tempoMap:project.tempoMap,events:project.events.map(v=>eventId(v)===id?e:v)});
}
export function beatPitchAt(input,offset){
 const e=createBeatEvent(input),q=canonicalBeat(offset);
 if(compareBeats(q,0)<0||compareBeats(q,e.durationBeats)>0)throw new RangeError('Offset outside event.');
 const points=e.pitchCurve;
 let lo=0,hi=points.length;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(compareBeats(points[mid].offsetBeats,q)<=0)lo=mid;else hi=mid;}
 const a=points[lo],b=points[lo+1];
 if(!b||a.offsetBeats===q)return a.pitch;
 return interpolatePitch(a.pitch,b.pitch,num(div(subtractBeats(q,a.offsetBeats),subtractBeats(b.offsetBeats,a.offsetBeats))));
}
function affine(map){return map.points.every((p,i)=>!map.points[i+1]||p.interpolation==='step'||p.bpm===map.points[i+1].bpm);}
function options(value={}){
 const maxErrorCents=finite(value.maxErrorCents??DEFAULT_WARP_ERROR_CENTS,'Warp tolerance'),maxPoints=value.maxPoints??MAX_POINTS;
 if(maxErrorCents<=0||!Number.isSafeInteger(maxPoints)||maxPoints<1||maxPoints>MAX_POINTS)throw new RangeError('Invalid warp tolerance or point cap.');
 return {maxErrorCents,maxPoints};
}
function push(out,position,pitch,cap){
 if(out.length>=cap)throw new RangeError('Curve realization exceeds point cap.');
 out.push({position,pitch});
}
// Exact knot insertion for piecewise-affine mappings, preserving contours.
// Source coordinate is a rational absolute position; each pitch interval is
// split at tempo boundaries, including discontinuities in instantaneous BPM.
function warpAffine(nodes,knots,mapCoordinate,cap){
 const out=[];let j=0;
 push(out,mapCoordinate(nodes[0].position),nodes[0].pitch,cap);
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i];
  while(j<knots.length&&compareBeats(knots[j],a.position)<=0)j++;
  while(j<knots.length&&compareBeats(knots[j],b.position)<0){
   const k=knots[j++];
   if(a.pitch!==b.pitch)push(out,mapCoordinate(k),interpolatePitch(a.pitch,b.pitch,num(div(subtractBeats(k,a.position),subtractBeats(b.position,a.position)))),cap);
  }
  push(out,mapCoordinate(b.position),b.pitch,cap);
 }
 return out;
}
function strictlyIncreasing(values,label){
 for(let i=1;i<values.length;i++)if(!(values[i]>values[i-1]))throw new RangeError(label+' collapses at numerical precision.');
}
function lastLE(points,x){
 let lo=0,hi=points.length;
 while(lo<hi){const m=(lo+hi)>>1;if(points[m]<=x)lo=m+1;else hi=m;}
 return lo-1;
}
// Numeric nonlinear warp. Split every nonconstant-pitch source segment at
// tempo knots. For a monotone differentiable transform with derivative in
// [m,M], normalized chord displacement <= (M-m)/(4m). BPM and period are
// monotone inside each supported ramp; the derivative ratio is maxBPM/minBPM
// for either mapping direction. Refine until the conservative ideal bound
// in cents is below tolerance (plus unbounded floating point roundoff).
function warpNumerical(nodes,knots,mapCoordinate,beatOf,map,cap,tolerance){
 const out=[],beatKnots=map.points.map(p=>num(p.beat));let j=0;
 const mapPoint=x=>finite(mapCoordinate(x),'Mapped point');
 const rate=(a,b,mid)=>{
  const index=lastLE(beatKnots,beatOf(mid)),p=map.points[index],next=map.points[index+1];
  if(index<0||!next||p.interpolation==='step'||p.bpm===next.bpm)return 0;
  // Clamp beat evaluation to this segment to avoid numerical inversion
  // crossing a knot and accidentally evaluating the next step.
  const low=beatKnots[index],high=beatKnots[index+1],clamp=x=>Math.max(low,Math.min(high,beatOf(x)));
  const b0=tempoAtBeat(map,clamp(a)),b1=tempoAtBeat(map,clamp(b));
  return Math.min(1,Math.abs(b1-b0)/(4*Math.min(b0,b1)));
 };
 function split(a,b,pa,pb,ta,tb,depth=0){
  if(!(tb>ta))throw new RangeError('Mapped curve points collapse.');
  const mid=a+(b-a)/2;
  if(pa===pb){push(out,tb,pb,cap);return;}
  if(!(mid>a&&mid<b))throw new RangeError('Source curve refinement loses precision.');
  if(Math.abs(pb-pa)*rate(a,b,mid)<=tolerance*.999){push(out,tb,pb,cap);return;}
  if(depth>=48)throw new RangeError('Curve refinement depth exceeded.');
  const pm=interpolatePitch(pa,pb,(mid-a)/(b-a)),tm=mapPoint(mid);
  split(a,mid,pa,pm,ta,tm,depth+1);split(mid,b,pm,pb,tm,tb,depth+1);
 }
 push(out,mapPoint(nodes[0].position),nodes[0].pitch,cap);
 for(let i=1;i<nodes.length;i++){
  const a=nodes[i-1],b=nodes[i];let left=a.position,pa=a.pitch,ta=out.at(-1).position;
  while(j<knots.length&&knots[j]<=left)j++;
  while(j<knots.length&&knots[j]<b.position){
   const k=knots[j++];if(a.pitch===b.pitch)continue;
   const pk=interpolatePitch(a.pitch,b.pitch,(k-a.position)/(b.position-a.position)),tk=mapPoint(k);
   split(left,k,pa,pk,ta,tk);left=k;pa=pk;ta=tk;
  }
  split(left,b.position,pa,b.pitch,ta,mapPoint(b.position));
 }
 return out;
}
function beatNodes(e){return e.pitchCurve.map(p=>({position:addBeats(e.startBeat,p.offsetBeats),pitch:p.pitch}));}
function secondsNodes(e){const start=numberToExactTime(e.start);return e.pitchCurve.map(p=>({position:addBeats(start,numberToExactTime(p.offsetSeconds)),pitch:p.pitch}));}
function realizeSeconds(e,start,end,points,exact){
 const duration=exact?num(subtractBeats(end,start)):end-start,s=exact?num(start):start;
 const curve=points.map((p,i)=>({offsetSeconds:i===0?0:exact?num(subtractBeats(p.position,start)):p.position-start,pitch:p.pitch}));
 strictlyIncreasing([s,...curve.slice(1).map(p=>s+p.offsetSeconds)],'Absolute curve');
 return createEvent({id:e.id,start:s,duration,amplitude:e.amplitude,pitchCurve:curve});
}
export function realizeAnchoredEvent(input,tempoMap,settings={}){
 const e=validateAnchoredEvent(input);if(e.anchor==='seconds')return e.event;
 const map=validateTempoMap(tempoMap),{maxErrorCents,maxPoints}=options(settings),nodes=beatNodes(e),endBeat=addBeats(e.startBeat,e.durationBeats);
 if(affine(map)){
  const convert=x=>beatToSecondsExact(map,x),start=convert(e.startBeat),end=convert(endBeat);
  return realizeSeconds(e,start,end,warpAffine(nodes,map.points.map(p=>p.beat),convert,maxPoints),true);
 }
 const numeric=nodes.map(p=>({...p,position:num(p.position)})),start=num(e.startBeat),end=num(endBeat);
 strictlyIncreasing(numeric.map(p=>p.position),'Beat curve');
 if(!(end>start)||numeric.at(-1).position>end)throw new RangeError('Beat duration collapses at numerical precision.');
 const convert=x=>beatToSeconds(map,x);
 return realizeSeconds(e,convert(start),convert(end),warpNumerical(numeric,map.points.map(p=>num(p.beat)),convert,x=>x,map,maxPoints,maxErrorCents),false);
}
// Explicit conversion of the anchor while preserving the realized contour.
// For nonaffine inverse maps the caller must opt into numerical evaluation.
// The resulting fractions encode the evaluated binary64 beats exactly, not
// an assertion that irrational mathematical coordinates became rational.
export function anchorEventToBeats(input,tempoMap,{mode='exact',...settings}={}){
 const wrapped=validateAnchoredEvent(input);if(wrapped.anchor==='beats')return wrapped;
 if(!['exact','numerical'].includes(mode))throw new RangeError('Unknown conversion mode.');
 const e=wrapped.event,map=validateTempoMap(tempoMap),{maxErrorCents,maxPoints}=options(settings),nodes=secondsNodes(e),startSeconds=numberToExactTime(e.start),endSeconds=addBeats(startSeconds,numberToExactTime(e.duration));
 let start,end,points;
 if(affine(map)){
  const convert=x=>secondsToBeatExact(map,x);start=convert(startSeconds);end=convert(endSeconds);
  points=warpAffine(nodes,map.points.map(p=>beatToSecondsExact(map,p.beat)),convert,maxPoints);
 }else{
  if(mode!=='numerical')throw new RangeError('Nonaffine inverse conversion requires explicit numerical mode.');
  const source=nodes.map(p=>({...p,position:num(p.position)})),s=num(startSeconds),f=num(endSeconds);
  strictlyIncreasing(source.map(p=>p.position),'Seconds curve');
  if(!(f>s)||source.at(-1).position>f)throw new RangeError('Seconds duration collapses at numerical precision.');
  const convert=x=>secondsToBeat(map,x),knots=map.points.map(p=>beatToSeconds(map,num(p.beat)));
  start=numberToExactTime(convert(s));end=numberToExactTime(convert(f));
  points=warpNumerical(source,knots,convert,convert,map,maxPoints,maxErrorCents).map(p=>({...p,position:numberToExactTime(p.position)}));
 }
 return createBeatEvent({anchor:'beats',id:e.id,startBeat:start,durationBeats:subtractBeats(end,start),amplitude:e.amplitude,pitchCurve:points.map(p=>({offsetBeats:subtractBeats(p.position,start),pitch:p.pitch}))});
}
export function anchorEventToSeconds(input,tempoMap,settings){const e=validateAnchoredEvent(input);return e.anchor==='seconds'?e:createSecondsEvent(realizeAnchoredEvent(e,tempoMap,settings));}
// The output is a validated legacy project, ready for existing transport/audio.
export function realizeAnchoredProject(input,settings={}){
 const project=validateAnchoredProject(input);let count=0;
 return createProject(project.events.map(e=>{
  const result=realizeAnchoredEvent(e,project.tempoMap,settings);count+=result.pitchCurve.length;
  if(count>MAX_REALIZED_POINTS)throw new RangeError('Realized project point limit exceeded.');
  return result;
 }));
}
export function toAnchoredAudioEvents(project,{warp={},...audioOptions}={}){
 return toAudioEvents(realizeAnchoredProject(project,warp),audioOptions);
}

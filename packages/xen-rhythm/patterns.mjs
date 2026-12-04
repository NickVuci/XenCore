// B.02.6c: construction and exact transformations of reference geometry.
// Reuse the cycle, subdivision, grid and collection validators. No events.
import {canonicalBeat,addBeats,subtractBeats,scaleBeats,compareBeats,createRhythmCycle,cycleDuration,cycleOnsets,MAX_CYCLE_STEPS} from './temporal.mjs';
import {createReferenceGrid,validateReferenceGrid,equalReferenceLevel,subdivideReferenceLevel,MAX_REFERENCE_LEVELS} from './reference.mjs';
import {createReferenceCollection,validateReferenceCollection,MAX_REFERENCE_GRIDS} from './collection.mjs';
function record(o,allowed,required=[]){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k))||required.some(k=>!Object.hasOwn(o,k)))
  throw new TypeError('Invalid rhythmic pattern specification.');
}
function count(n){if(!Number.isSafeInteger(n)||n<1||n>MAX_CYCLE_STEPS)throw new RangeError('Invalid positive rhythmic division count.');return n;}
function rebuild(g,changes){return createReferenceGrid({period:g.period,origin:g.origin,levels:g.levels,...changes});}
// Group contiguous existing pulses by counts, not by assuming equal lengths.
// The group and pulse levels retain actual durations; no automatic accents.
export function createGroupedReferenceGrid(spec){
 record(spec,['pulses','groups','origin','groupAccents','pulseAccents'],['pulses','groups']);
 const c=createRhythmCycle(spec.pulses),pulses=c.steps;
 if(!Array.isArray(spec.groups)||!spec.groups.length||spec.groups.length>pulses.length)throw new RangeError('Invalid pulse grouping.');
 const groups=Array.from(spec.groups,count);
 if(groups.reduce((a,b)=>a+b,0)!==pulses.length)throw new RangeError('Groups must partition every pulse exactly.');
 let offset=0;
 const steps=groups.map(n=>{const d=cycleDuration(createRhythmCycle(pulses.slice(offset,offset+n)));offset+=n;return d;});
 return createReferenceGrid({period:cycleDuration(c),origin:spec.origin,levels:[
  {id:'group',role:'group',steps,accents:spec.groupAccents??null},
  {id:'pulse',role:'pulse',parentId:'group',steps:pulses,accents:spec.pulseAccents??null}
 ]});
}
// Atomic extension by one refinement. Uniform counts, per-parent counts, or
// the existing weighted forms. A count describes equal parts of that parent,
// not a count of whole-cycle divisions or conventional notation.
export function appendReferenceSubdivision(input,parentId,spec){
 const g=validateReferenceGrid(input);
 record(spec,['id','role','count','countsByStep','weights','weightsByStep','accents'],['id']);
 if(g.levels.length>=MAX_REFERENCE_LEVELS)throw new RangeError('Too many reference levels.');
 const parent=parentId==='cycle'?[g.period]:g.levels.find(l=>l.id===parentId)?.steps;
 if(!parent)throw new RangeError('Unknown parent.');
 const modes=['count','countsByStep','weights','weightsByStep'].filter(k=>Object.hasOwn(spec,k));
 if(modes.length!==1)throw new TypeError('Supply exactly one subdivision mode.');
 const mode=modes[0];let weights,weightsByStep;
 if(mode==='count'){
  const n=count(spec.count);
  if(n*parent.length>MAX_CYCLE_STEPS)throw new RangeError('Too many subdivision steps.');
  weights=Array(n).fill(1);
 }else if(mode==='countsByStep'){
  if(!Array.isArray(spec.countsByStep)||spec.countsByStep.length!==parent.length)throw new RangeError('One count per parent step is required.');
  const ns=Array.from(spec.countsByStep,count);
  if(ns.reduce((a,b)=>a+b,0)>MAX_CYCLE_STEPS)throw new RangeError('Too many subdivision steps.');
  weightsByStep=ns.map(n=>Array(n).fill(1));
 }else if(mode==='weights'){
  if(!Array.isArray(spec.weights)||!spec.weights.length||spec.weights.length*parent.length>MAX_CYCLE_STEPS)throw new RangeError('Too many or invalid subdivision steps.');
  weights=spec.weights;
 }else{
  if(!Array.isArray(spec.weightsByStep)||spec.weightsByStep.length!==parent.length)throw new RangeError('One weight sequence per parent step is required.');
  const lengths=Array.from(spec.weightsByStep,w=>{if(!Array.isArray(w)||!w.length)throw new RangeError('Invalid subdivision weights.');return w.length;});
  if(lengths.reduce((a,b)=>a+b,0)>MAX_CYCLE_STEPS)throw new RangeError('Too many subdivision steps.');
  weightsByStep=spec.weightsByStep;
 }
 const level=subdivideReferenceLevel(g,parentId,{id:spec.id,role:spec.role??'subdivision',weights,weightsByStep,accents:spec.accents??null});
 return rebuild(g,{levels:[...g.levels,level]});
}
// Equal-span pulse streams: 3:5 means three and five equal pulses within
// the same explicit duration, not 3- and 5-beat cycles. For unequal streams
// and independent cycle durations use createReferenceCollection directly.
export function createPulseReferenceCollection(spec){
 record(spec,['period','origin','streams'],['period','streams']);
 const period=cycleDuration(createRhythmCycle([spec.period])),origin=canonicalBeat(spec.origin===undefined?0:spec.origin);
 if(!Array.isArray(spec.streams)||!spec.streams.length||spec.streams.length>MAX_REFERENCE_GRIDS)throw new RangeError('Invalid pulse stream count.');
 return createReferenceCollection(Array.from(spec.streams,s=>{
  record(s,['id','count','phase','accents'],['id','count']);
  const phase=canonicalBeat(s.phase===undefined?0:s.phase);
  return {id:s.id,grid:createReferenceGrid({period,origin:addBeats(origin,phase),levels:[
   equalReferenceLevel(period,count(s.count),{accents:s.accents??null})
  ]})};
 }));
}
// A whole-grid affine map x -> pivot + factor*(x-pivot) + shift.
// Scale durations, not accent weights. No tempo or event transformations.
function affine(options){
 record(options,['factor','pivot','shift']);
 const factor=canonicalBeat(options.factor===undefined?1:options.factor),pivot=canonicalBeat(options.pivot===undefined?0:options.pivot),shift=canonicalBeat(options.shift===undefined?0:options.shift);
 if(compareBeats(factor,0)<=0)throw new RangeError('Temporal scale factor must be positive.');
 return {factor,pivot,shift};
}
function apply(g,{factor,pivot,shift}){
 if(factor==='1/1'&&shift==='0/1')return g;
 return rebuild(g,{period:scaleBeats(g.period,factor),origin:addBeats(addBeats(pivot,scaleBeats(subtractBeats(g.origin,pivot),factor)),shift),
  levels:g.levels.map(l=>({...l,steps:l.steps.map(d=>scaleBeats(d,factor))}))});
}
export function transformReferenceGrid(input,options={}){
 return apply(validateReferenceGrid(input),affine(options));
}
export function transformReferenceCollection(input,options={}){
 const c=validateReferenceCollection(input),a=affine(options);
 if(a.factor==='1/1'&&a.shift==='0/1'||!c.grids.length)return c;
 return createReferenceCollection(c.grids.map(e=>({id:e.id,grid:apply(e.grid,a)})));
}
// Rotate at a COMMON boundary of all explicit levels. Keep origin fixed;
// the old phase becomes phase zero, rotating duration and accent together.
// Reject cuts through a span rather than implicitly splitting it or breaking
// hierarchy. A phase shift that preserves all spans is the affine shift API.
export function rotateReferenceGrid(input,phase){
 const g=validateReferenceGrid(input),p=canonicalBeat(phase);
 if(compareBeats(p,0)<0||compareBeats(p,g.period)>=0)throw new RangeError('Rotation phase must lie in [0,period).');
 if(p==='0/1')return g;
 if(!g.levels.length)throw new RangeError('Rotation must occur at a common explicit level boundary.');
 const rotate=(a,i)=>[...a.slice(i),...a.slice(0,i)];
 const levels=g.levels.map(l=>{
  const index=cycleOnsets(createRhythmCycle(l.steps)).indexOf(p);
  if(index<0)throw new RangeError('Rotation must occur at a common explicit level boundary.');
  return {...l,steps:rotate(l.steps,index),accents:l.accents===null?null:rotate(l.accents,index)};
 });
 return rebuild(g,{levels});
}

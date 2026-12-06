// Exact recurring reference layers; these are not sounded events.
import {bigInt} from './integer.mjs';
import {canonicalBeat,addBeats,subtractBeats,scaleBeats,compareBeats,createRhythmCycle,cycleDuration,cycleOnsets,locateBeat,subdivideDuration,MAX_CYCLE_STEPS} from './temporal.mjs';
export const MAX_REFERENCE_LEVELS=32, MAX_REFERENCE_GUIDES=65536;
const roles=new Set(['meter','group','pulse','subdivision']);
const FORMAT='xen-rhythm-reference-v1', cache=new WeakMap();
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function record(o,allowed,required=[]){
  if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!allowed.includes(k))||required.some(k=>!own(o,k)))
    throw new TypeError('Invalid reference object or unknown field.');
}
function idCheck(id){
  if(typeof id!=='string'||!/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(id)||id==='cycle')throw new TypeError('Invalid or reserved level ID.');
}
const freezeArray=a=>Object.freeze(a);
function build(spec){
  record(spec,['period','origin','levels'],['period']);
  const period=canonicalBeat(spec.period),origin=canonicalBeat(spec.origin===undefined?0:spec.origin);
  const root=createRhythmCycle([period]);
  const input=spec.levels===undefined?[]:spec.levels;
  if(!Array.isArray(input)||input.length>MAX_REFERENCE_LEVELS)throw new RangeError('Too many reference levels.');
  const map=new Map(),levels=[],marks=new Map();
  function mark(phase,member){
    if(!marks.has(phase))marks.set(phase,[]);
    marks.get(phase).push(Object.freeze(member));
  }
  mark('0/1',{levelId:'cycle',role:'cycle',stepIndex:0,accent:null});
  for(const raw of input){
    record(raw,['id','role','steps','parentId','accents'],['id','role','steps']);
    idCheck(raw.id);
    if(map.has(raw.id)||!roles.has(raw.role))throw new TypeError('Duplicate level or unknown role.');
    const cycle=createRhythmCycle(raw.steps),offsets=cycleOnsets(cycle);
    if(cycleDuration(cycle)!==period)throw new RangeError('Each level must partition the common period exactly.');
    const parentId=raw.parentId===undefined?null:raw.parentId;
    if(parentId!==null&&parentId!=='cycle'&&!map.has(parentId))throw new RangeError('Parent must precede child.');
    if(parentId!==null){
      const parentOffsets=parentId==='cycle'?['0/1']:map.get(parentId).offsets;
      const positions=new Set(offsets);
      if(parentOffsets.some(p=>!positions.has(p)))throw new RangeError('Child must refine every parent boundary.');
    }
    let accents=null;
    if(raw.accents!==undefined&&raw.accents!==null){
      if(!Array.isArray(raw.accents)||raw.accents.length!==cycle.steps.length)throw new RangeError('One accent per segment is required.');
      accents=freezeArray(Array.from(raw.accents,a=>{
        const r=canonicalBeat(a);if(compareBeats(r,0)<0)throw new RangeError('Accent weights must be nonnegative.');
        return r;
      }));
    }
    const level=Object.freeze({id:raw.id,role:raw.role,parentId,steps:cycle.steps,accents});
    levels.push(level);map.set(level.id,{level,cycle,offsets});
    offsets.forEach((phase,i)=>mark(phase,{levelId:level.id,role:level.role,stepIndex:i,accent:accents?accents[i]:null}));
  }
  const grid=Object.freeze({format:FORMAT,period,origin,levels:freezeArray(levels)});
  const phases=freezeArray([...marks].sort((a,b)=>compareBeats(a[0],b[0])).map(([phase,members])=>Object.freeze({phase,members:freezeArray(members)})));
  cache.set(grid,{root,map,phases});return grid;
}
export function createReferenceGrid(spec){return build(spec);}
export function validateReferenceGrid(grid){
  if(cache.has(grid))return grid;
  record(grid,['format','period','origin','levels'],['format','period','origin','levels']);
  if(grid.format!==FORMAT||typeof grid.period!=='string'||typeof grid.origin!=='string'||!Array.isArray(grid.levels))
    throw new TypeError('Invalid reference grid version.');
  for(const l of grid.levels){
    record(l,['id','role','parentId','steps','accents'],['id','role','parentId','steps','accents']);
    if(!Array.isArray(l.steps)||Array.from(l.steps).some(s=>typeof s!=='string')||
       (l.accents!==null&&(!Array.isArray(l.accents)||Array.from(l.accents).some(a=>typeof a!=='string'))))
      throw new TypeError('Serialized values must be exact strings.');
  }
  return build({period:grid.period,origin:grid.origin,levels:grid.levels});
}
export function serializeReferenceGrid(grid){return JSON.stringify(validateReferenceGrid(grid));}
export function deserializeReferenceGrid(json){return validateReferenceGrid(JSON.parse(json));}
export function equalReferenceLevel(period,count,{id='pulse',role='pulse',parentId=null,accents=null}={}){
  if(!Number.isSafeInteger(count)||count<1||count>MAX_CYCLE_STEPS)throw new RangeError('Invalid division count.');
  idCheck(id);if(!roles.has(role))throw new TypeError('Unknown role.');
  return {id,role,parentId,steps:subdivideDuration(period,Array(count).fill(1)),accents};
}
// A different positive weight sequence can subdivide each parent segment.
// Result is a level specification; add it explicitly to a new grid.
export function subdivideReferenceLevel(input,parentId,{id,role='subdivision',weights,weightsByStep,accents=null}){
  const grid=validateReferenceGrid(input),m=cache.get(grid);
  idCheck(id);if(!roles.has(role))throw new TypeError('Unknown role.');
  const steps=parentId==='cycle'?[grid.period]:m.map.get(parentId)?.level.steps;
  if(!steps)throw new RangeError('Unknown parent.');
  if((weights===undefined)===(weightsByStep===undefined))throw new TypeError('Supply one subdivision specification.');
  if(weightsByStep!==undefined&&(!Array.isArray(weightsByStep)||weightsByStep.length!==steps.length))
    throw new RangeError('One weight sequence per parent segment is required.');
  const result=[];
  for(let i=0;i<steps.length;i++){
    result.push(...subdivideDuration(steps[i],weightsByStep===undefined?weights:weightsByStep[i]));
    if(result.length>MAX_CYCLE_STEPS)throw new RangeError('Too many subdivision steps.');
  }
  return {id,role,parentId,steps:freezeArray(result),accents};
}
function phasesFor(grid,levelIds){
  const m=cache.get(grid);
  if(levelIds===undefined)return m.phases;
  if(!Array.isArray(levelIds)||!levelIds.length||new Set(levelIds).size!==levelIds.length||
     Array.from(levelIds).some(id=>id!=='cycle'&&!m.map.has(id)))throw new RangeError('Select known unique levels.');
  const ids=new Set(levelIds);
  return m.phases.map(p=>({phase:p.phase,members:freezeArray(p.members.filter(x=>ids.has(x.levelId)))})).filter(p=>p.members.length);
}
export function referencePhases(input,{levelIds}={}){
  const grid=validateReferenceGrid(input);
  return freezeArray(phasesFor(grid,levelIds).map(p=>Object.freeze({phase:p.phase,members:p.members})));
}
function bound(phases,phase,strict){
  let lo=0,hi=phases.length;
  while(lo<hi){
    const mid=(lo+hi)>>1,cmp=compareBeats(phases[mid].phase,phase);
    if(cmp<0||(strict&&cmp===0))lo=mid+1;else hi=mid;
  }
  return lo;
}
function ordinal(grid,phases,beat,strict){
  const at=locateBeat(cache.get(grid).root,beat,grid.origin);
  return BigInt(at.cycleIndex)*bigInt(phases.length)+bigInt(bound(phases,at.phase,strict));
}
function guideAt(grid,phases,ordinal){
  const n=bigInt(phases.length);let cycle=ordinal/n,index=ordinal%n;
  if(index<0n){index+=n;cycle--;}
  const p=phases[Number(index)];
  const beat=addBeats(addBeats(grid.origin,scaleBeats(grid.period,cycle)),p.phase);
  return Object.freeze({beat,cycleIndex:cycle.toString(),phase:p.phase,members:p.members});
}
// Closed [start,end] interval; no duplicate boundary, no partial results.
// Count using exact ordinals before allocation, even on enormous timelines.
export function referenceGuidesInRange(input,start,end,{levelIds,maxGuides=4096}={}){
  const grid=validateReferenceGrid(input),phases=phasesFor(grid,levelIds);
  if(compareBeats(start,end)>0)throw new RangeError('Invalid reference range.');
  if(!Number.isSafeInteger(maxGuides)||maxGuides<1||maxGuides>MAX_REFERENCE_GUIDES)throw new RangeError('Invalid guide limit.');
  const first=ordinal(grid,phases,start,false),last=ordinal(grid,phases,end,true);
  if(last-first>bigInt(maxGuides))throw new RangeError('Reference guide limit exceeded.');
  // Count with a Number (bounded by maxGuides above), never a BigInt loop
  // counter: an optimised BigInt increment returned wrong ordinals in one
  // browser engine. The ordinals themselves stay exact BigInts.
  const result=[],count=Number(last-first);for(let i=0;i<count;i++)result.push(guideAt(grid,phases,first+bigInt(i)));
  return freezeArray(result);
}
// Inclusive previous/next; exact nearest with explicit tie policy.
export function nearestReferenceGuide(input,beat,{levelIds,direction='nearest',tie='earlier'}={}){
  if(!['nearest','previous','next'].includes(direction)||!['earlier','later'].includes(tie))throw new TypeError('Invalid guide query policy.');
  const grid=validateReferenceGrid(input),phases=phasesFor(grid,levelIds);
  const next=guideAt(grid,phases,ordinal(grid,phases,beat,false));
  if(compareBeats(next.beat,beat)===0||direction==='next')return next;
  const prev=guideAt(grid,phases,ordinal(grid,phases,beat,false)-1n);
  if(direction==='previous')return prev;
  const cmp=compareBeats(subtractBeats(beat,prev.beat),subtractBeats(next.beat,beat));
  return cmp<0||(cmp===0&&tie==='earlier')?prev:next;
}
// Containing spans at every selected layer, with exact half-open boundaries.
export function referenceSpansAt(input,beat,{levelIds}={}){
  const grid=validateReferenceGrid(input),m=cache.get(grid);
  const ids=levelIds===undefined?['cycle',...m.map.keys()]:levelIds;
  phasesFor(grid,ids); // validate filter
  return freezeArray(ids.map(id=>{
    const entry=m.map.get(id),p=locateBeat(entry?.cycle??m.root,beat,grid.origin);
    const start=subtractBeats(beat,p.offsetInStep);
    return Object.freeze({levelId:id,role:entry?.level.role??'cycle',cycleIndex:p.cycleIndex,stepIndex:p.stepIndex,start,end:addBeats(start,p.stepDuration),
      duration:p.stepDuration,offset:p.offsetInStep,accent:entry?.level.accents?.[p.stepIndex]??null});
  }));
}

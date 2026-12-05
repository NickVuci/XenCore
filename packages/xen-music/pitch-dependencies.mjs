// B.03.5c — immutable in-memory context + event transactions.
// Replacement continuity is an explicit assertion, never inferred from pitch.
import {resolveMusicalPitch,absolutePitchIdentity,intervalValueKey,qualifiedPitchPositionKey,pitchToHz} from '../xen-math/index.mjs';
import {createPitchContourProject,realizePitchContourProject,isPitchAnchoredContour,detachPitchContour,reassignPitchContour} from './pitch-contour.mjs';
import {createEditHistory} from './history.mjs';
import {MAX_EVENTS} from './model.mjs';

function fail(message){throw new RangeError('Pitch dependencies: '+message);}
function fields(o,required,optional=[]){
 if(!o||typeof o!=='object'||Array.isArray(o)||![Object.prototype,null].includes(Object.getPrototypeOf(o))||
 required.some(k=>!Object.hasOwn(o,k))||Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k)))fail('invalid record fields.');
}
function checkedProject(p){realizePitchContourProject(p);return p;}
function id(e){return isPitchAnchoredContour(e)||e.anchor==='beats'?e.id:e.event.id;}
const freeze=Object.freeze;
function contextCheck(c){if(c!==null)resolveMusicalPitch(c,absolutePitchIdentity(0));return c;}
function rootOf(c,referenceId){return c?.bindings.find(x=>x.referenceId===referenceId)?.rootId;}
function referenceOf(c,referenceId){return c?.collection.references.find(r=>r.id===referenceId);}
function dependency(e,c){
 if(!isPitchAnchoredContour(e))return null;
 const identity=e.pitchAnchor,r=resolveMusicalPitch(c,identity);
 const position=identity.kind==='degree'?identity.position:null;
 return freeze({eventId:e.id,kind:identity.kind,rootId:r.rootId,referenceId:position?.referenceId??null,
  memberId:position?.memberId??null,periodIndex:position?.periodIndex??null,
  positionKey:position?qualifiedPitchPositionKey(position):null,intervalKey:intervalValueKey(r.interval),anchorPitch:r.pitch});
}
function append(map,key,value){if(key===null)return;let a=map.get(key);if(!a){a=[];map.set(key,a);}a.push(value);}
function groups(map){return freeze([...map].map(([key,eventIds])=>freeze({key,eventIds:freeze(eventIds)})));}
// Each nominal degree remains a separate row even at identical exact value.
export function pitchDependencyIndex(project){
 const p=checkedProject(project),roots=new Map(),references=new Map(),positions=new Map(),members=new Map(),rows=[];
 for(const e of p.events){
  const d=dependency(e,p.context);if(!d)continue;
  rows.push(d);append(roots,d.rootId,d.eventId);append(references,d.referenceId,d.eventId);
  append(members,d.referenceId===null?null:d.referenceId+':'+d.memberId,d.eventId);append(positions,d.positionKey,d.eventId);
 }
 return freeze({events:freeze(rows),roots:groups(roots),references:groups(references),members:groups(members),positions:groups(positions)});
}
export function validatePitchDependencyProject(p){
 const groups=new Map(),frequencies=new Map();
 for(const d of pitchDependencyIndex(p).events){
  // Identical acoustic values under a shared root are valid aliases.
  // Distinct exact values must not collapse to the same binary64 pitch.
  const key=d.rootId+':'+d.anchorPitch;
  if(groups.has(key)&&groups.get(key)!==d.intervalKey)fail('distinct exact anchors collapse numerically.');
  groups.set(key,d.intervalKey);
  const frequencyKey=d.rootId+':'+pitchToHz(d.anchorPitch);
  if(frequencies.has(frequencyKey)&&frequencies.get(frequencyKey)!==d.intervalKey)fail('distinct exact anchors collapse numerically in frequency.');
  frequencies.set(frequencyKey,d.intervalKey);
 }
 return p;
}
function optionsFor(p,c,options){
 fields(options,[],['retainReferenceIds','actions']);
 const {retainReferenceIds=[],actions=[]}=options;
 if(!Array.isArray(retainReferenceIds)||retainReferenceIds.length>32||new Set(retainReferenceIds).size!==retainReferenceIds.length)fail('invalid continuity declarations.');
 const retain=new Set(retainReferenceIds);
 for(const key of retain){
  const old=referenceOf(p.context,key),next=referenceOf(c,key);
  if(!old||!next||old===next||rootOf(p.context,key)!==rootOf(c,key))fail('continuity requires replaced reference with unchanged root identity.');
 }
 if(!Array.isArray(actions)||actions.length>MAX_EVENTS)fail('invalid action list.');
 const actionMap=new Map(),events=new Map(p.events.map(e=>[id(e),e]));
 for(const a of actions){
  if(a?.kind==='detach')fields(a,['eventId','kind']);
  else if(a?.kind==='reassign')fields(a,['eventId','kind','identity','mode']);
  else fail('unknown action.');
  if(!isPitchAnchoredContour(events.get(a.eventId))||actionMap.has(a.eventId))fail('actions require distinct existing bound events.');
  if(a.kind==='reassign'&&!['preserve','follow'].includes(a.mode))fail('reassignment requires explicit mode.');
  actionMap.set(a.eventId,a);
 }
 return {retain,actionMap};
}
function retainedAllowed(d,oldContext,newContext,retain){
 if(!newContext?.roots.some(r=>r.id===d.rootId))fail('root removal requires explicit detach or reassignment: '+d.eventId);
 if(d.referenceId===null)return;
 const old=referenceOf(oldContext,d.referenceId),next=referenceOf(newContext,d.referenceId);
 if(!next||rootOf(newContext,d.referenceId)!==d.rootId)fail('reference removal or root rebinding requires explicit action: '+d.eventId);
 if(old!==next&&!retain.has(d.referenceId))fail('replacement requires explicit nominal continuity or event action: '+d.eventId);
 if(!next.members.some(m=>m.id===d.memberId)||next.period===null&&d.periodIndex!==0n)fail('removed or invalid qualified member requires explicit action: '+d.eventId);
}
function buildCandidate(p,context,options){
 const c=contextCheck(context),{retain,actionMap}=optionsFor(p,c,options);
 const report=[],events=p.events.map(e=>{
  const before=dependency(e,p.context);if(!before)return e;
  const action=actionMap.get(e.id);let next,kind;
  if(action?.kind==='detach'){next=detachPitchContour(e,p.context);kind='detach';}
  else if(action?.kind==='reassign'){next=reassignPitchContour(e,p.context,c,action.identity,{mode:action.mode});kind='reassign-'+action.mode;}
  else{
   retainedAllowed(before,p.context,c,retain);
   next=reassignPitchContour(e,p.context,c,e.pitchAnchor,{mode:'follow'});kind='retain';
  }
  const after=dependency(next,c);
  report.push(freeze({eventId:e.id,kind,before,after,anchorDeltaCents:after===null?null:after.anchorPitch-before.anchorPitch}));
  return next;
 });
 const same=context===p.context&&events.every((e,i)=>e===p.events[i]);
 const project=validatePitchDependencyProject(same?p:createPitchContourProject({context:c,tempoMap:p.tempoMap,events}));
 return {project,report:freeze(report)};
}
// Session revisions are monotonic, including undo/redo. Plans cannot be
// constructed or replayed externally, even when undo restores the same object.
export function createPitchDependencyHistory(initial,{limit=64}={}){
 const history=createEditHistory(validatePitchDependencyProject(checkedProject(initial)),{normalize:checkedProject,limit});
 const plans=new WeakMap();let busy=false;
 function guarded(fn){if(busy)fail('reentrant dependency transaction.');busy=true;try{return fn();}finally{busy=false;}}
 const snapshot=()=>freeze(history.snapshot());
 function plan(context,options={}){
  const s=history.snapshot(),{project,report}=buildCandidate(s.value,context,options);
  const preview=freeze({project,report,dependencies:pitchDependencyIndex(project),baseVersion:s.version});
  plans.set(preview,{source:s.value,version:s.version,context:s.value.context});return preview;
 }
 function commit(preview,label='Retune pitch references'){
  const base=plans.get(preview),s=history.snapshot();
  if(!base||base.source!==s.value||base.version!==s.version||base.context!==s.value.context)fail('invalid or stale transaction plan.');
  if(typeof label!=='string'||!label.trim())fail('invalid history label.');
  const changed=history.commit(()=>preview.project,label);
  plans.delete(preview);return changed;
 }
 // Ordinary pitch/tempo/event edits invalidate previews too, but may not
 // bypass reference dependency policy by changing the context.
 function edit(transform,label='Edit musical events'){
  if(typeof transform!=='function'||typeof label!=='string'||!label.trim())fail('invalid edit.');
  return history.commit(p=>{
   const next=validatePitchDependencyProject(checkedProject(transform(p)));
   if(next.context!==p.context)fail('reference changes require a dependency transaction.');
   return next;
  },label);
 }
 return freeze({snapshot,plan:(...args)=>guarded(()=>plan(...args)),commit:(...args)=>guarded(()=>commit(...args)),
  edit:(...args)=>guarded(()=>edit(...args)),undo:()=>guarded(history.undo),redo:()=>guarded(history.redo)});
}

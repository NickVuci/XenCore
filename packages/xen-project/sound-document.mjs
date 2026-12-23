// The optional `sound` section of xen-workstation-project-v1 (D-007, D-035 Q1): which instrument each
// event plays, its expression, the routing, the mix and the records of the samples it uses.
// A sidecar keyed by event ID: musical identity (pitchContext, music, rhythm) is never touched.
//
// XenCore owns the shape of the section, its references and its edits. What makes an instrument, an
// automation lane, a mix or a sample record valid is known only by the sound engine that plays them, and
// reaches this module through useSoundRules(). Validation rejects, never repairs. Two things are kept
// exactly as they are in the file instead: an instrument the engine doesn't have, so a later build (or
// the author's) still plays it, and, when no engine is loaded, all of those parts. So a page without
// sound can open, edit and save any project.
import {record,reject,at} from '../xen-music/strict-json.mjs';

export const SOUND_VERSION=1;
export const SOUND_LIMITS=Object.freeze({instruments:4096,knots:262144,eventEntries:100000,lanes:64,modulators:16});
const SOUND_KEYS=['version','defaultInstrument','instruments','events','routing','mix','assets'];
const ID=/^[A-Za-z][A-Za-z0-9_.:-]{0,127}$/;
const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const dangerous=new Set(['__proto__','constructor','prototype']);

// ---- The engine's half ------------------------------------------------------
const RULES=freeze(['instrument','lane','modulator','resize','mix','asset']);
let rules=null;
/**
 * Give XenCore the rules of the sound engine in use (null: no engine). XenSound registers its own when
 * '@nickvuci/xensound/project' is imported. Every function throws to reject and returns the canonical
 * form that is stored and written:
 *   instrument(raw)            {name, definition, values, assets}, where assets lists the IDs of the
 *                              samples it plays; null when the engine doesn't have its definition
 *   lane(raw, target)          an automation lane {knots: [...], ...}
 *   modulator(raw, index)      a modulator
 *   resize(expression, {oldDuration, newDuration, anchor})   expression after an event's edge moved
 *   mix(raw)                   a mix {buses: [{busId, ...}], ...}
 *   asset(raw)                 a sample record {assetId, ...}
 * Documents that were accepted before stay as they are, so register the engine before opening a project.
 */
export function useSoundRules(next){
 if(next!==null)for(const name of RULES)if(typeof next?.[name]!=='function')throw new TypeError('Sound rules need a function '+name+'().');
 rules=next===null?null:freeze(Object.fromEntries(RULES.map(name=>[name,next[name]])));
}
/** Whether an engine's rules are in use. */
export const hasSoundRules=()=>rules!==null;

function deepFreeze(v){if(v&&typeof v==='object'){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;}
const plainCopy=v=>deepFreeze(JSON.parse(JSON.stringify(v)));
const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
/** A part only an engine can judge, kept as it is once it has the shape that the rest of the section relies on. */
function keep(raw,path,shaped,expected){if(!isRecord(raw)||!shaped(raw))reject('FIELDS',path,'expected '+expected+'.');return plainCopy(raw);}

function map(o,path,max){
 if(!o||typeof o!=='object'||Array.isArray(o)||![Object.prototype,null].includes(Object.getPrototypeOf(o)))reject('FIELDS',path,'expected an object map.');
 const keys=Object.keys(o);
 if(keys.length>max)reject('LIMIT',path,'too many entries (at most '+max+').');
 for(const k of keys)if(dangerous.has(k))reject('FIELDS',path,'forbidden key.');
 return keys.sort();
}

/** The checked instrument, and the IDs of the samples it plays (none when the engine can't tell). */
function checkInstrument(raw,id,path){
 record(raw,['instanceId','name','definition','values','presetOrigin'],[],path);
 if(raw.instanceId!==id)reject('ID',path+'.instanceId','must equal its key.');
 if(typeof raw.name!=='string'||!raw.name||raw.name.length>200)reject('STRING',path+'.name','invalid name.');
 record(raw.definition,['id','version'],[],path+'.definition');
 if(typeof raw.definition.id!=='string'||!ID.test(raw.definition.id)||!Number.isSafeInteger(raw.definition.version)||raw.definition.version<1)
  reject('ID',path+'.definition','invalid definition reference.');
 let origin=null;
 if(raw.presetOrigin!==null){record(raw.presetOrigin,['presetId'],[],path+'.presetOrigin');
  if(typeof raw.presetOrigin.presetId!=='string'||!ID.test(raw.presetOrigin.presetId))reject('ID',path+'.presetOrigin.presetId','invalid preset id.');
  origin=freeze({presetId:raw.presetOrigin.presetId});}
 if(!isRecord(raw.values))reject('FIELDS',path+'.values','expected parameter values.');
 const known=rules&&at(path,()=>rules.instrument(raw));
 if(!known)return {instrument:plainCopy(raw),assets:[]};
 return {instrument:freeze({instanceId:id,name:known.name,definition:known.definition,values:known.values,presetOrigin:origin}),assets:known.assets};
}
function checkExpression(raw,path,budget){
 record(raw,[],['automation','modulators'],path);
 const out={};
 if(own(raw,'automation')){
  const lanes={};
  for(const target of map(raw.automation,path+'.automation',SOUND_LIMITS.lanes)){
   const p=path+'.automation.'+target,given=raw.automation[target];
   const lane=rules?at(p,()=>rules.lane(given,target)):keep(given,p,v=>Array.isArray(v.knots)&&v.knots.length>0,'a lane with knots');
   budget.knots+=lane.knots.length;lanes[target]=lane;
  }
  out.automation=freeze(lanes);
 }
 if(own(raw,'modulators')){
  if(!Array.isArray(raw.modulators)||raw.modulators.length>SOUND_LIMITS.modulators)reject('LIMIT',path+'.modulators','up to '+SOUND_LIMITS.modulators+' modulators.');
  out.modulators=freeze(raw.modulators.map((m,i)=>{
   const p=path+'.modulators['+i+']';
   return rules?at(p,()=>rules.modulator(m,i)):keep(m,p,()=>true,'a modulator');
  }));
 }
 if(budget.knots>SOUND_LIMITS.knots)reject('LIMIT',path,'project expression exceeds '+SOUND_LIMITS.knots+' knots.');
 return freeze(out);
}
const checkMix=(raw,path)=>rules?at(path,()=>rules.mix(raw)):
 keep(raw,path,v=>Array.isArray(v.buses)&&v.buses.every(b=>isRecord(b)&&typeof b.busId==='string'&&!!b.busId),'a mix with buses');
const checkAsset=(raw,path)=>rules?at(path,()=>rules.asset(raw)):keep(raw,path,v=>typeof v.assetId==='string','a sample record');

/**
 * Validate a decoded `sound` value against the project's event IDs. Returns the canonical frozen form
 * (key order fixed, defaults resolved) that the writer emits, so written files round-trip byte for byte.
 */
export function validateSound(raw,eventIds,path='$.sound'){
 record(raw,SOUND_KEYS,[],path);
 if(raw.version!==SOUND_VERSION)reject('VERSION',path+'.version','unsupported sound version.');
 const instruments={},samples=new Map();
 for(const id of map(raw.instruments,path+'.instruments',SOUND_LIMITS.instruments)){
  if(!ID.test(id))reject('ID',path+'.instruments','invalid instance id '+JSON.stringify(id.slice(0,80))+'.');
  const {instrument,assets}=checkInstrument(raw.instruments[id],id,path+'.instruments.'+id);
  instruments[id]=instrument;samples.set(id,assets);
 }
 const known=id=>own(instruments,id);
 if(raw.defaultInstrument!==null&&(typeof raw.defaultInstrument!=='string'||!known(raw.defaultInstrument)))
  reject('REFERENCE',path+'.defaultInstrument','must be null or an instrument id.');
 const live=new Set(eventIds),events={},budget={knots:0};
 for(const id of map(raw.events,path+'.events',SOUND_LIMITS.eventEntries)){
  const p=path+'.events.'+id,e=raw.events[id];
  if(!live.has(id))reject('REFERENCE',p,'no event with this id.');
  record(e,[],['instrument','expression'],p);
  if(!own(e,'instrument')&&!own(e,'expression'))reject('FIELDS',p,'empty sound entry.');
  const entry={};
  if(own(e,'instrument')){if(typeof e.instrument!=='string'||!known(e.instrument))reject('REFERENCE',p+'.instrument','unknown instrument.');entry.instrument=e.instrument;}
  if(own(e,'expression'))entry.expression=checkExpression(e.expression,p+'.expression',budget);
  events[id]=freeze(entry);
 }
 const mix=raw.mix===null?null:checkMix(raw.mix,path+'.mix');
 const buses=new Set(mix?mix.buses.map(b=>b.busId):[]),routing={};
 for(const id of map(raw.routing,path+'.routing',SOUND_LIMITS.instruments)){
  if(!known(id))reject('REFERENCE',path+'.routing.'+id,'unknown instrument.');
  if(!buses.has(raw.routing[id]))reject('REFERENCE',path+'.routing.'+id,'unknown bus.');
  routing[id]=raw.routing[id];
 }
 const assets={};
 for(const id of map(raw.assets,path+'.assets',SOUND_LIMITS.instruments)){
  const m=checkAsset(raw.assets[id],path+'.assets.'+id);
  if(m.assetId!==id)reject('ID',path+'.assets.'+id,'assetId must equal its key.');
  assets[id]=m;
 }
 // Every sample an instrument plays has its record (hash, licence) travelling with the project.
 for(const [id,used] of samples)
  for(const asset of used)if(!own(assets,asset))reject('REFERENCE',path+'.instruments.'+id,'sample asset '+asset+' has no manifest in sound.assets.');
 return freeze({version:SOUND_VERSION,defaultInstrument:raw.defaultInstrument,instruments:freeze(instruments),events:freeze(events),
  routing:freeze(routing),mix,assets:freeze(assets)});
}

/** An empty sound section: every event plays the built-in basic oscillator (today's sound). */
export const emptySound=()=>freeze({version:SOUND_VERSION,defaultInstrument:null,instruments:freeze({}),events:freeze({}),routing:freeze({}),mix:null,assets:freeze({})});
export const isEmptySound=s=>s===null||(s.defaultInstrument===null&&!Object.keys(s.instruments).length&&!Object.keys(s.events).length&&s.mix===null&&!Object.keys(s.assets).length);

/** The instance an event plays, or null for the built-in basic oscillator. */
export function instrumentFor(sound,eventId){
 if(!sound)return null;
 const id=(eventId===null?undefined:sound.events[eventId]?.instrument)??sound.defaultInstrument;
 return id===null||id===undefined?null:sound.instruments[id];
}

// ---- Edits (B.05.8b). Each returns plain sound data; createPitchDocument validates the result. ----
const base=sound=>sound??emptySound();
const withEvents=(sound,events)=>({...sound,events});
function entryWithout(entry,key){const {[key]:_,...rest}=entry??{};return Object.keys(rest).length?rest:null;}
function setEntry(events,id,entry){const next={...events};if(entry)next[id]=entry;else delete next[id];return next;}

/** Add (or replace with an identical copy) an instrument instance. A different instance under an existing id is refused. */
export function addInstrument(sound,instance){
 const s=base(sound),{instanceId,name,definition,values,presetOrigin=null}=instance;
 const given={instanceId,name,definition,values,presetOrigin},v=rules?rules.instrument(given):given;
 if(!v)throw new RangeError('This sound engine has no instrument '+definition?.id+'@'+definition?.version+'.');
 const existing=s.instruments[instanceId],stored={instanceId,name:v.name,definition:v.definition,values:v.values,presetOrigin};
 if(existing&&JSON.stringify(existing)!==JSON.stringify(stored))throw new RangeError('Instrument '+instanceId+' already exists with different settings; edit it or use a new id.');
 return {...s,instruments:{...s.instruments,[instanceId]:stored}};
}
/** Assign an instrument (or null: the project default) to events; one transaction, undoable as one step. */
export function assignInstrument(sound,eventIds,instanceId){
 const s=base(sound);
 if(instanceId!==null&&!own(s.instruments,instanceId))throw new RangeError('Unknown instrument '+instanceId+'.');
 const events={...s.events};
 for(const id of eventIds){
  const entry=events[id],next=instanceId===null?entryWithout(entry,'instrument'):{...entry,instrument:instanceId};
  if(next)events[id]=next;else delete events[id];
 }
 return withEvents(s,events);
}
export function setDefaultInstrument(sound,instanceId){
 const s=base(sound);
 if(instanceId!==null&&!own(s.instruments,instanceId))throw new RangeError('Unknown instrument '+instanceId+'.');
 return {...s,defaultInstrument:instanceId};
}
/** Copy an instance under a new id and assign it to the given events ("make unique"). */
export function makeUnique(sound,eventIds,instanceId,newId){
 const s=base(sound),inst=s.instruments[instanceId];
 if(!inst)throw new RangeError('Unknown instrument '+instanceId+'.');
 if(own(s.instruments,newId))throw new RangeError('Instrument id '+newId+' is taken.');
 const copy=plainCopy({...inst,instanceId:newId});
 const routing=s.routing[instanceId]===undefined?s.routing:{...s.routing,[newId]:s.routing[instanceId]};
 return assignInstrument({...s,instruments:{...s.instruments,[newId]:copy},routing},eventIds,newId);
}
/** Remove instruments no event, default or route uses. */
export function removeUnusedInstruments(sound){
 const s=base(sound),used=new Set([s.defaultInstrument,...Object.values(s.events).map(e=>e.instrument)].filter(Boolean));
 const instruments=Object.fromEntries(Object.entries(s.instruments).filter(([id])=>used.has(id)));
 const routing=Object.fromEntries(Object.entries(s.routing).filter(([id])=>used.has(id)));
 return {...s,instruments,routing};
}
export function setExpression(sound,eventId,expression){
 const s=base(sound),entry=s.events[eventId];
 return withEvents(s,setEntry(s.events,eventId,expression===null?entryWithout(entry,'expression'):{...entry,expression}));
}
export function setMix(sound,mix){
 const s=base(sound),buses=new Set(mix?(rules?rules.mix(mix):mix).buses.map(b=>b.busId):[]);
 // Routes to buses that no longer exist are removed with the mix change (same transaction).
 const routing=Object.fromEntries(Object.entries(s.routing).filter(([,bus])=>buses.has(bus)));
 return {...s,mix,routing};
}
export function setRouting(sound,instanceId,busId){
 const s=base(sound);
 if(!own(s.instruments,instanceId))throw new RangeError('Unknown instrument '+instanceId+'.');
 const routing={...s.routing};if(busId===null)delete routing[instanceId];else routing[instanceId]=busId;
 return {...s,routing};
}
export function addAssetManifest(sound,manifest){
 const s=base(sound),m=rules?rules.asset(manifest):manifest,existing=s.assets[m.assetId];
 if(existing&&existing.sha256!==m.sha256)throw new RangeError('A different asset is already recorded under '+m.assetId+'.');
 return {...s,assets:{...s.assets,[m.assetId]:m}};
}

/**
 * Sound after a musical edit (proposal §3.2), computed in the same transaction:
 * entries of events that no longer exist are removed; a resized event's event-time lanes follow the
 * D-030 rule (right edge: start-anchored, unchanged; left edge: end-anchored, shifted by the change).
 * Moves, pitch transforms, gain and tempo leave sound unchanged (rhythmic lanes follow the tempo map).
 * How a lane shifts is the engine's rule, so without one a new start is refused for a note with lanes.
 */
export function carrySound(sound,eventIds,{resized=null}={}){
 if(!sound)return null;
 const live=new Set(eventIds);
 let events=Object.fromEntries(Object.entries(sound.events).filter(([id])=>live.has(id)));
 if(resized){
  const {id,side,oldSeconds,newSeconds}=resized,entry=events[id];
  if(entry?.expression?.automation&&side==='left'&&oldSeconds!==newSeconds){
   if(!rules)reject('DEPENDENCY','$.sound.events.'+id,'the sound automation of this note has to follow its new start, which needs a sound engine.');
   events={...events,[id]:{...entry,expression:rules.resize(entry.expression,{oldDuration:oldSeconds,newDuration:newSeconds,anchor:'end'})}};
  }
 }
 if(!resized&&Object.keys(events).length===Object.keys(sound.events).length)return sound;
 return {...sound,events};
}

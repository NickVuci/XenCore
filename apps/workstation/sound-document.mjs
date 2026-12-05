// B.05.8a — the optional `sound` section of xen-workstation-project-v1 (D-007, D-035 Q1).
// A sidecar keyed by event ID: musical identity (pitchContext, music, rhythm) is never touched.
// Pure (no Web Audio). Validation rejects, never repairs; the only tolerated unknowns are instrument
// definitions this build does not have (kept verbatim and reported as unavailable, proposal §9.2).
import * as S from '../../packages/xen-audio/sound/index.mjs';
import * as X from '../../packages/xen-audio/xensound/index.mjs';
import {record,reject,at} from '../../packages/xen-music/strict-json.mjs';

export const SOUND_VERSION=1;
export const SOUND_LIMITS=Object.freeze({instruments:4096,knots:262144,eventEntries:100000});
const SOUND_KEYS=['version','defaultInstrument','instruments','events','routing','mix','assets'];
const freeze=Object.freeze,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const dangerous=new Set(['__proto__','constructor','prototype']);

function deepFreeze(v){if(v&&typeof v==='object'){Object.values(v).forEach(deepFreeze);Object.freeze(v);}return v;}
const plainCopy=v=>deepFreeze(JSON.parse(JSON.stringify(v)));
function map(o,path,max){
 if(!o||typeof o!=='object'||Array.isArray(o)||![Object.prototype,null].includes(Object.getPrototypeOf(o)))reject('FIELDS',path,'expected an object map.');
 const keys=Object.keys(o);
 if(keys.length>max)reject('LIMIT',path,'too many entries (at most '+max+').');
 for(const k of keys)if(dangerous.has(k))reject('FIELDS',path,'forbidden key.');
 return keys.sort();
}
/** True when this build can play the instance's definition. */
export function definitionAvailable(definition){
 try{S.getDefinition(definition.id,definition.version);return true;}catch{return false;}
}
const engineOf=instance=>definitionAvailable(instance.definition)?S.getDefinition(instance.definition.id,instance.definition.version).engine:null;

function checkInstance(raw,id,path){
 record(raw,['instanceId','name','definition','values','presetOrigin'],[],path);
 if(raw.instanceId!==id)reject('ID',path+'.instanceId','must equal its key.');
 if(typeof raw.name!=='string'||!raw.name||raw.name.length>200)reject('STRING',path+'.name','invalid name.');
 record(raw.definition,['id','version'],[],path+'.definition');
 if(typeof raw.definition.id!=='string'||!S.ID.test(raw.definition.id)||!Number.isSafeInteger(raw.definition.version)||raw.definition.version<1)
  reject('ID',path+'.definition','invalid definition reference.');
 let origin=null;
 if(raw.presetOrigin!==null){record(raw.presetOrigin,['presetId'],[],path+'.presetOrigin');
  if(typeof raw.presetOrigin.presetId!=='string'||!S.ID.test(raw.presetOrigin.presetId))reject('ID',path+'.presetOrigin.presetId','invalid preset id.');
  origin=freeze({presetId:raw.presetOrigin.presetId});}
 if(!raw.values||typeof raw.values!=='object'||Array.isArray(raw.values))reject('FIELDS',path+'.values','expected parameter values.');
 // Unknown definition: kept verbatim so a later build (or the author's) still plays it; never rewritten.
 if(!definitionAvailable(raw.definition))return plainCopy(raw);
 const v=at(path,()=>S.validateInstance(raw));
 return freeze({instanceId:v.instanceId,name:v.name,definition:v.definition,values:v.values,presetOrigin:origin});
}
function checkExpression(raw,path,budget){
 record(raw,[],['automation','modulators'],path);
 const out={};
 if(own(raw,'automation')){
  const lanes={};
  for(const target of map(raw.automation,path+'.automation',Object.keys(X.TARGETS).length)){
   const lane=at(path+'.automation.'+target,()=>X.validateLane(raw.automation[target],target));
   budget.knots+=lane.knots.length;lanes[target]=lane;
  }
  out.automation=freeze(lanes);
 }
 if(own(raw,'modulators')){
  if(!Array.isArray(raw.modulators)||raw.modulators.length>X.LANE_LIMITS.modulators)reject('LIMIT',path+'.modulators','up to '+X.LANE_LIMITS.modulators+' modulators.');
  out.modulators=freeze(raw.modulators.map((m,i)=>at(path+'.modulators['+i+']',()=>X.validateModulator(m,i))));
 }
 if(budget.knots>SOUND_LIMITS.knots)reject('LIMIT',path,'project expression exceeds '+SOUND_LIMITS.knots+' knots.');
 return freeze(out);
}

/**
 * Validate a decoded `sound` value against the project's event IDs. Returns the canonical frozen form
 * (key order fixed, defaults resolved) that the writer emits, so written files round-trip byte for byte.
 */
export function validateSound(raw,eventIds,path='$.sound'){
 record(raw,SOUND_KEYS,[],path);
 if(raw.version!==SOUND_VERSION)reject('VERSION',path+'.version','unsupported sound version.');
 const instruments={};
 for(const id of map(raw.instruments,path+'.instruments',SOUND_LIMITS.instruments)){
  if(!S.ID.test(id))reject('ID',path+'.instruments','invalid instance id '+JSON.stringify(id.slice(0,80))+'.');
  instruments[id]=checkInstance(raw.instruments[id],id,path+'.instruments.'+id);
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
 const mix=raw.mix===null?null:at(path+'.mix',()=>X.validateMix(raw.mix));
 const buses=new Set(mix?mix.buses.map(b=>b.busId):[]),routing={};
 for(const id of map(raw.routing,path+'.routing',SOUND_LIMITS.instruments)){
  if(!known(id))reject('REFERENCE',path+'.routing.'+id,'unknown instrument.');
  if(!buses.has(raw.routing[id]))reject('REFERENCE',path+'.routing.'+id,'unknown bus.');
  routing[id]=raw.routing[id];
 }
 const assets={};
 for(const id of map(raw.assets,path+'.assets',SOUND_LIMITS.instruments)){
  const m=at(path+'.assets.'+id,()=>X.checkAssetManifest(raw.assets[id]));
  if(m.assetId!==id)reject('ID',path+'.assets.'+id,'assetId must equal its key.');
  assets[id]=m;
 }
 // Every sample zone names an asset whose manifest (hash, licence) travels with the project.
 for(const inst of Object.values(instruments))if(engineOf(inst)==='xs-sample')
  for(const z of inst.values.zones)if(!own(assets,z.assetId))reject('REFERENCE',path+'.instruments.'+inst.instanceId,'sample asset '+z.assetId+' has no manifest in sound.assets.');
 return freeze({version:SOUND_VERSION,defaultInstrument:raw.defaultInstrument,instruments:freeze(instruments),events:freeze(events),
  routing:freeze(routing),mix,assets:freeze(assets)});
}

/** An empty sound section: every event plays the built-in basic oscillator (today's sound). */
export const emptySound=()=>freeze({version:SOUND_VERSION,defaultInstrument:null,instruments:freeze({}),events:freeze({}),routing:freeze({}),mix:null,assets:freeze({})});
export const isEmptySound=s=>s===null||(s.defaultInstrument===null&&!Object.keys(s.instruments).length&&!Object.keys(s.events).length&&s.mix===null&&!Object.keys(s.assets).length);

/** The instance an event plays, or null for the built-in basic oscillator. */
export function instrumentFor(sound,eventId){
 if(!sound)return null;
 const id=sound.events[eventId]?.instrument??sound.defaultInstrument;
 return id===null||id===undefined?null:sound.instruments[id];
}

/**
 * Loss report (proposal §9.2): what will not be heard as saved. `assetAvailable(assetId)` says whether
 * the run-time asset registry holds a verified copy (default: the xensound registry).
 */
export function soundReport(sound,eventIds,{assetAvailable=id=>X.getSampleAsset(id)!==null}={}){
 const empty={unavailableInstruments:[],missingAssets:[],inactiveLanes:[],ok:true};
 if(!sound)return freeze(empty);
 const users=new Map();
 for(const id of eventIds){const inst=instrumentFor(sound,id);if(inst){if(!users.has(inst.instanceId))users.set(inst.instanceId,[]);users.get(inst.instanceId).push(id);}}
 const unavailable=[],missing=new Map(),inactive=[];
 for(const inst of Object.values(sound.instruments)){
  const events=users.get(inst.instanceId)??[];
  if(!definitionAvailable(inst.definition)){unavailable.push(freeze({instanceId:inst.instanceId,name:inst.name,definition:inst.definition.id+'@'+inst.definition.version,eventIds:freeze(events)}));continue;}
  if(engineOf(inst)==='xs-sample')for(const z of inst.values.zones)if(!assetAvailable(z.assetId)){
   const m=missing.get(z.assetId)??{assetId:z.assetId,instanceIds:[],eventIds:[]};
   if(!m.instanceIds.includes(inst.instanceId)){m.instanceIds.push(inst.instanceId);m.eventIds.push(...events);}
   missing.set(z.assetId,m);
  }
 }
 for(const id of eventIds){
  const expression=sound.events[id]?.expression;if(!expression)continue;
  const inst=instrumentFor(sound,id),engine=inst?engineOf(inst):'basic-oscillator';
  const targets=[...Object.keys(expression.automation??{}),...(expression.modulators??[]).map(m=>m.target)];
  for(const target of new Set(targets))if(!X.TARGETS[target].engines.includes(engine))
   inactive.push(freeze({eventId:id,target,instanceId:inst?.instanceId??null}));
 }
 const report={unavailableInstruments:freeze(unavailable),missingAssets:freeze([...missing.values()].map(m=>freeze({...m,instanceIds:freeze(m.instanceIds),eventIds:freeze(m.eventIds)}))),
  inactiveLanes:freeze(inactive)};
 report.ok=!report.unavailableInstruments.length&&!report.missingAssets.length&&!report.inactiveLanes.length;
 return freeze(report);
}

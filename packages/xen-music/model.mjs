// B.01.4: pure, tuning-independent musical events. No browser or audio state.
import {pitchToHz, interpolatePitch, transpose} from '../xen-math/index.mjs';

export const PROJECT_FORMAT = 'xen-music-v1';
export const MAX_POINTS = 16384;
export const MAX_EVENTS = 16384;
// Only objects constructed by this module are trusted.
const trustedEvents=new WeakSet(), projectMeta=new WeakMap();

/** @typedef {{offsetSeconds:number,pitch:number}} PitchPoint */
/** @typedef {{id:string,start:number,duration:number,amplitude:number,pitchCurve:PitchPoint[]}} MusicalEvent */
/** @typedef {{format:'xen-music-v1',events:MusicalEvent[]}} MusicalProject */

function object(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value)))
    throw new TypeError(label + ' must be a plain object.');
  if (Object.keys(value).some(k => !keys.includes(k)))
    throw new TypeError(label + ' contains unsupported fields.');
}
function finite(n, label) {
  if (!Number.isFinite(n)) throw new RangeError(label + ' must be finite.');
  return n === 0 ? 0 : n;
}
function nonnegative(n, label) {
  n = finite(n,label);
  if (n < 0) throw new RangeError(label + ' must be nonnegative.');
  return n;
}
function idValue(id) {
  if (typeof id !== 'string' || !id.trim()) throw new TypeError('Event id must be a nonempty string.');
  return id;
}
function validPitch(pitch) {
  pitch = finite(pitch,'Pitch');
  pitchToHz(pitch); // ensure this coordinate has a finite positive numerical frequency
  return pitch;
}

/** Validate and detach one event. No quantization or display rounding. */
export function createEvent(input) {
  if(trustedEvents.has(input))return input;
  object(input,['id','start','duration','amplitude','pitchCurve'],'Event');
  const id = idValue(input.id), start = nonnegative(input.start,'Start');
  const duration = finite(input.duration,'Duration');
  if (!(duration > 0) || !Number.isFinite(start+duration) || start+duration <= start)
    throw new RangeError('Duration must be positive and distinguishable at event start.');
  const amplitude = nonnegative(input.amplitude,'Amplitude');
  if (amplitude > 1) throw new RangeError('Amplitude must lie in [0, 1].');
  if (!Array.isArray(input.pitchCurve) || !input.pitchCurve.length || input.pitchCurve.length > MAX_POINTS)
    throw new RangeError('Pitch curve must contain 1–16384 points.');
  let previous = -1;
  const pitchCurve = Array.from(input.pitchCurve,(point,i)=>{
    object(point,['offsetSeconds','pitch'],'Pitch point');
    const offsetSeconds = nonnegative(point.offsetSeconds,'Pitch point time');
    if ((i===0 && offsetSeconds!==0) || offsetSeconds<=previous || offsetSeconds>duration)
      throw new RangeError('Curve offsets must start at zero, strictly increase, and not exceed duration.');
    previous = offsetSeconds;
    return Object.freeze({offsetSeconds,pitch:validPitch(point.pitch)});
  });
  const event=Object.freeze({id,start,duration,amplitude,pitchCurve:Object.freeze(pitchCurve)});
  trustedEvents.add(event);return event;
}

/** Constant pitch is a one-point curve held for the entire event. */
export function createNote({id,start,duration,pitch,amplitude=0.14}) {
  return createEvent({id,start,duration,amplitude,pitchCurve:[{offsetSeconds:0,pitch}]});
}

/** Canonical, detached project; overlapping events are intentionally legal. */
export function createProject(events=[]) {
  if (!Array.isArray(events) || events.length>MAX_EVENTS)
    throw new RangeError('Project requires an array of at most 16384 events.');
  const ids = new Set();
  const normalized = Array.from(events,event=>{
    const result=createEvent(event);
    if (ids.has(result.id)) throw new Error('Duplicate event id: '+result.id);
    ids.add(result.id);
    return result;
  });
  return canonicalProject(normalized);
}

function canonicalProject(events){
  const p=Object.freeze({format:PROJECT_FORMAT,events:Object.freeze(events)});
  let duration=0,points=0;
  for(const e of events){duration=Math.max(duration,e.start+e.duration);points+=e.pitchCurve.length;}
  projectMeta.set(p,{duration,points});
  return p;
}
export function validateProject(project) {
  if(projectMeta.has(project))return project;
  object(project,['format','events'],'Project');
  if (project.format!==PROJECT_FORMAT) throw new Error('Unsupported musical project format.');
  if (!Array.isArray(project.events)) throw new TypeError('Project events must be an array.');
  return createProject(project.events);
}

function pitchAtValidated(event, offset) {
  const points=event.pitchCurve;
  let lo=0,hi=points.length;
  while (hi-lo>1) {
    const mid=Math.floor((lo+hi)/2);
    if (points[mid].offsetSeconds<=offset) lo=mid; else hi=mid;
  }
  const a=points[lo],b=points[lo+1];
  if (!b || offset===a.offsetSeconds) return a.pitch;
  return interpolatePitch(a.pitch,b.pitch,(offset-a.offsetSeconds)/(b.offsetSeconds-a.offsetSeconds));
}

/** Evaluate a relative event time, including both endpoints. */
export function pitchAt(event,offsetSeconds) {
  const e=createEvent(event), offset=nonnegative(offsetSeconds,'Offset');
  if (offset>e.duration) throw new RangeError('Offset exceeds event duration.');
  return pitchAtValidated(e,offset);
}

/** Return detached curves for playback starting partway into a note. */
export function slicePitchCurve(event,offsetSeconds) {
  const e=createEvent(event),offset=nonnegative(offsetSeconds,'Offset');
  if (offset>e.duration) throw new RangeError('Offset exceeds event duration.');
  return [{offsetSeconds:0,pitch:pitchAtValidated(e,offset)},...e.pitchCurve
    .filter(p=>p.offsetSeconds>offset)
    .map(p=>({offsetSeconds:p.offsetSeconds-offset,pitch:p.pitch}))];
}

function locate(project,id) {
  idValue(id);
  const i=project.events.findIndex(e=>e.id===id);
  if(i===-1) throw new Error('Unknown event id: '+id);
  return i;
}
export function findEvent(project,id){
  const p=validateProject(project);idValue(id);
  return p.events.find(e=>e.id===id)??null;
}
export function addEvent(project,event) {
  const p=validateProject(project),e=createEvent(event);
  if(p.events.length>=MAX_EVENTS)throw new RangeError('Project requires an array of at most 16384 events.');
  if(findEvent(p,e.id))throw new Error('Duplicate event id: '+e.id);
  return canonicalProject([...p.events,e]);
}
function equalEvent(a,b){
  return a===b||(a.id===b.id&&a.start===b.start&&a.duration===b.duration&&a.amplitude===b.amplitude&&
    a.pitchCurve.length===b.pitchCurve.length&&a.pitchCurve.every((p,i)=>
      p.pitch===b.pitchCurve[i].pitch&&p.offsetSeconds===b.pitchCurve[i].offsetSeconds));
}
export function replaceEvent(project,id,replacement) {
  const p=validateProject(project),i=locate(p,id),e=createEvent(replacement);
  if(e.id!==id) throw new Error('Replacement must retain event id.');
  if(equalEvent(p.events[i],e))return p;
  const events=p.events.slice();events[i]=e;return canonicalProject(events);
}
export function removeEvent(project,id) {
  const p=validateProject(project),i=locate(p,id),events=p.events.slice();
  events.splice(i,1);return canonicalProject(events);
}
/** Replace a group atomically; validate each replacement once and scan the project once. */
export function replaceEvents(project,replacements) {
  const p=validateProject(project);
  if(!Array.isArray(replacements))throw new TypeError('Expected replacement events array.');
  const pending=new Map();
  for(const input of replacements){
    const e=createEvent(input);
    if(pending.has(e.id))throw new Error('Duplicate replacement id: '+e.id);
    pending.set(e.id,e);
  }
  if(!pending.size)return p;
  let changed=false;
  const events=p.events.map(old=>{
    if(!pending.has(old.id))return old;
    const next=pending.get(old.id);pending.delete(old.id);
    if(equalEvent(old,next))return old;
    changed=true;return next;
  });
  if(pending.size)throw new Error('Unknown event id: '+pending.keys().next().value);
  return changed?canonicalProject(events):p;
}
/** Remove selected events atomically; unknown IDs reject the entire operation. */
export function removeEvents(project,ids) {
  const p=validateProject(project);
  if(!Array.isArray(ids))throw new TypeError('Expected event IDs array.');
  const pending=new Set(ids.map(idValue));
  if(!pending.size)return p;
  const events=p.events.filter(e=>!pending.delete(e.id));
  if(pending.size)throw new Error('Unknown event id: '+pending.values().next().value);
  return canonicalProject(events);
}
/** Preview one event without creating or scanning a project. */
export function shiftedEvent(event,{deltaSeconds=0,deltaCents=0}={}) {
  const e=createEvent(event);
  finite(deltaSeconds,'Time shift');finite(deltaCents,'Pitch shift');
  if(deltaSeconds===0&&deltaCents===0)return e;
  return createEvent({...e,start:e.start+deltaSeconds,
    pitchCurve:e.pitchCurve.map(point=>({...point,pitch:transpose(point.pitch,deltaCents)}))});
}
export function stretchedEvent(event,duration) {
  const e=createEvent(event);finite(duration,'New duration');
  if(duration===e.duration)return e;
  return createEvent({...e,duration,pitchCurve:e.pitchCurve.map(point=>({
    offsetSeconds:point.offsetSeconds===e.duration?duration:(point.offsetSeconds/e.duration)*duration,
    pitch:point.pitch}))});
}
export function moveEvent(project,id,options) {
  const p=validateProject(project),i=locate(p,id);
  return replaceEvent(p,id,shiftedEvent(p.events[i],options));
}
export function resizeEvent(project,id,duration) {
  const p=validateProject(project),i=locate(p,id);
  return replaceEvent(p,id,stretchedEvent(p.events[i],duration));
}
export function setAmplitude(project,id,amplitude) {
  const p=validateProject(project),i=locate(p,id);
  return replaceEvent(p,id,createEvent({...p.events[i],amplitude}));
}
export function projectDuration(project) {
  return projectMeta.get(validateProject(project)).duration;
}
export function projectPointCount(project) {
  return projectMeta.get(validateProject(project)).points;
}

/** JSON version is explicit. Reject unknown fields rather than discard them. */
export function serializeProject(project) {
  return JSON.stringify(validateProject(project));
}
export function deserializeProject(json) {
  if(typeof json!=='string') throw new TypeError('Expected project JSON text.');
  return validateProject(JSON.parse(json));
}

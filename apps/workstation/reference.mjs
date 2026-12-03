// Optional pitch references. No mutation of the musical event model.
import {hzToPitch,ratioToCents,centsToRatio,nearestPeriodPitch,periodPitch,periodGuidesInRange}
  from '../../packages/xen-math/index.mjs';
import {createEvent,replaceEvent,validateProject} from '../../packages/xen-music/index.mjs';
import {MIN_FREQUENCY,MAX_FREQUENCY} from '../../packages/xen-audio/index.mjs';
export const MIN_PITCH=hzToPitch(MIN_FREQUENCY),MAX_PITCH=hzToPitch(MAX_FREQUENCY);
export const DEFAULT_REFERENCE=Object.freeze({rootHz:220,periodCents:1200,showGuides:true,snapEnabled:false});
const keys=['rootHz','periodCents','showGuides','snapEnabled'];
export function validateReference(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length!==keys.length||
      keys.some(k=>!Object.hasOwn(input,k)))throw new TypeError('Invalid pitch reference settings.');
  const {rootHz,periodCents,showGuides,snapEnabled}=input;
  if(!Number.isFinite(rootHz)||rootHz<MIN_FREQUENCY||rootHz>MAX_FREQUENCY)
    throw new RangeError('Root must be within 15–16000 Hz.');
  if(!Number.isFinite(periodCents)||periodCents<=0)
    throw new RangeError('Period must be positive.');
  const root=hzToPitch(rootHz);
  // Reject periods that cannot be distinguished in the supported pitch range
  // or would need unsafe integer repetition indices.
  if(root+periodCents===root||MAX_PITCH+periodCents===MAX_PITCH)
    throw new RangeError('Period is below numerical pitch resolution.');
  for(const p of [MIN_PITCH,MAX_PITCH])nearestPeriodPitch(p,root,periodCents);
  if(typeof showGuides!=='boolean'||typeof snapEnabled!=='boolean')
    throw new TypeError('Guide and locking settings must be Boolean.');
  return {rootHz,periodCents,showGuides,snapEnabled};
}
function positiveNumber(text){
  const s=String(text).trim();
  if(!/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))
    throw new RangeError('Enter a positive numerical value.');
  const n=Number(s);
  if(!Number.isFinite(n)||n<=0)throw new RangeError('Enter a positive finite value.');
  return n;
}
export function parsePeriod(text,unit){
  if(unit==='cents')return positiveNumber(text);
  if(unit!=='ratio')throw new RangeError('Unknown period unit.');
  const parts=String(text).split('/');
  if(parts.length>2)throw new RangeError('Use a ratio such as 3/2 or a decimal.');
  const ratio=positiveNumber(parts[0])/(parts.length===2?positiveNumber(parts[1]):1);
  if(!Number.isFinite(ratio)||ratio<=1)throw new RangeError('Period ratio must exceed 1/1.');
  return ratioToCents(ratio);
}
export function displayPeriod(cents,unit){
  if(unit==='cents')return String(cents);
  if(unit!=='ratio')throw new RangeError('Unknown period unit.');
  const ratio=centsToRatio(cents);
  if(ratio<=1)throw new RangeError('Period is too small to display as a ratio.');
  return String(ratio);
}
// Find the closest available guide constrained to an audible interval.
// If the interval contains no guide, return null instead of silently clamping
// to a non-guide pitch.
export function snapPitch(pitch,reference,min=MIN_PITCH,max=MAX_PITCH){
  const r=validateReference(reference),root=hzToPitch(r.rootHz),p=r.periodCents;
  if(!Number.isFinite(pitch)||!Number.isFinite(min)||!Number.isFinite(max)||min>max)
    throw new RangeError('Invalid snap range.');
  const low=Math.max(min,MIN_PITCH),high=Math.min(max,MAX_PITCH);
  if(low>high)return null;
  let g=nearestPeriodPitch(Math.max(low,Math.min(high,pitch)),root,p);
  if(g.pitch<low)g={index:g.index+1,pitch:periodPitch(root,p,g.index+1)};
  else if(g.pitch>high)g={index:g.index-1,pitch:periodPitch(root,p,g.index-1)};
  return g.pitch>=low&&g.pitch<=high?g.pitch:null;
}
export function visibleGuides(reference,min,max,limit=128){
  const r=validateReference(reference),root=hzToPitch(r.rootHz);
  if(!Number.isFinite(min)||!Number.isFinite(max)||min>max||!Number.isInteger(limit)||limit<1||limit>4096)
    throw new RangeError('Invalid guide viewport or limit.');
  if(!r.showGuides)return {guides:[],dense:false};
  if((max-min)/r.periodCents+1>limit){
    return {guides:root>=min&&root<=max?[{index:0,pitch:root}]:[],dense:true};
  }
  return {guides:periodGuidesInRange(min,max,root,r.periodCents,limit),dense:false};
}
export function retuneEvent(project,id,reference){
  const validated=validateProject(project);
  const e=validated.events.find(e=>e.id===id);
  if(!e)throw new Error('Unknown event id: '+id);
  return replaceEvent(validated,id,createEvent({...e,pitchCurve:e.pitchCurve.map(p=>{
    const pitch=snapPitch(p.pitch,reference);
    if(pitch===null)throw new RangeError('No audible guide is available.');
    return {...p,pitch};
  })}));
}

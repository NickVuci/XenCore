import {MIN_TIME_SPAN,MIN_PITCH_RANGE} from './viewport.mjs';
import {MIN_PITCH,MAX_PITCH} from './reference.mjs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// The time domain extends beyond the composition/current window, not a fixed song length.
// Freeze it for each drag so the window tracks the pointer without feedback.
export function navigatorDomain(view,duration,axis,position=0){
 if(axis==='pitch')return {min:MIN_PITCH,max:MAX_PITCH,minSpan:MIN_PITCH_RANGE};
 const end=Math.max(8,duration,view.start+view.span,position);
 return {min:0,max:Math.min(Number.MAX_VALUE,Math.max(end*1.15,view.start+view.span+view.span*.2)),minSpan:MIN_TIME_SPAN};
}
export function navigatorInterval(view,axis){
 return axis==='pitch'?{low:view.low,high:view.low+view.range}:{low:view.start,high:view.start+view.span};
}
export function dragInterval(interval,domain,part,delta){
 const {min,max,minSpan}=domain,{low,high}=interval;
 if(!Number.isFinite(delta)||!['body','low','high'].includes(part))throw new RangeError('Invalid navigator drag');
 if(part==='body'){
  const shift=clamp(delta,min-low,max-high);
  return {low:low+shift,high:high+shift};
 }
 if(part==='low')return {low:clamp(low+delta,min,high-minSpan),high};
 return {low,high:clamp(high+delta,low+minSpan,max)};
}
export function intervalView(view,axis,interval){
 const {low,high}=interval;
 return axis==='pitch'?{...view,low,range:high-low}:{...view,start:low,span:high-low};
}
export function intervalFractions(interval,domain){
 const span=domain.max-domain.min;
 return {low:clamp((interval.low-domain.min)/span,0,1),high:clamp((interval.high-domain.min)/span,0,1)};
}

// B.02.3 — monotonic beat <-> elapsed seconds maps, independent of sound.
import {bigInt} from './integer.mjs';
import {BigRational} from '../xen-math/index.mjs';
import {canonicalBeat,evaluateRhythmValue} from './temporal.mjs';
export const TEMPO_INTERPOLATIONS=Object.freeze(['step','linear-bpm','linear-period']);
export const MAX_TEMPO_POINTS=4096;
// A documented numerical evaluation envelope, not a restriction on exact maps.
export const NUMERICAL_BPM_RANGE=Object.freeze({min:.001,max:1000000});
const FORMAT='xen-tempo-map-v1',cache=new WeakMap(),zero=BigRational.fromInt(0),one=BigRational.fromInt(1),two=BigRational.fromInt(2),sixty=BigRational.fromInt(60);
const str=r=>r.toFractionString();
function rat(v){const [n,d]=canonicalBeat(v).split('/');return BigRational.from(BigInt(n),BigInt(d));}
function positive(v){const r=rat(v);if(r.num<=0n)throw new RangeError('BPM must be positive.');return r;}
function record(o,keys,required=keys){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!keys.includes(k))||required.some(k=>!Object.hasOwn(o,k)))throw new TypeError('Invalid tempo map fields.');
}
function constant(a,b){return !b||a.interpolation==='step'||a.bpm.eq(b.bpm);}
function exactDelta(a,b,dx){
 if(dx.num===0n)return zero;
 if(constant(a,b))return dx.mul(a.period);
 if(a.interpolation==='linear-bpm')throw new RangeError('Nonconstant linear BPM integration requires numerical evaluation.');
 const width=b.beat.sub(a.beat);
 return dx.mul(a.period.add(b.period.sub(a.period).mul(dx).div(width).div(two)));
}
function build(spec,serialized=false){
 record(spec,['startSeconds','points'],['points']);
 const start=rat(spec.startSeconds===undefined?0:spec.startSeconds);
 if(!Array.isArray(spec.points)||spec.points.length<1||spec.points.length>MAX_TEMPO_POINTS)throw new RangeError('Expected 1–4096 tempo points.');
 const points=Array.from(spec.points,p=>{
  record(p,['beat','bpm','interpolation']);
  if(serialized&&(typeof p.beat!=='string'||typeof p.bpm!=='string'))throw new TypeError('Serialized tempo coordinates must be exact strings.');
  if(!TEMPO_INTERPOLATIONS.includes(p.interpolation))throw new RangeError('Unknown tempo interpolation.');
  const bpm=positive(p.bpm);return {beat:rat(p.beat),bpm,period:sixty.div(bpm),interpolation:p.interpolation};
 });
 if(points.at(-1).interpolation!=='step')throw new RangeError('The final tempo point must use step extrapolation.');
 for(let i=1;i<points.length;i++)if(points[i].beat.cmp(points[i-1].beat)<=0)throw new RangeError('Tempo points must be strictly increasing in beat position.');
 const exactSeconds=[start];
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],prior=exactSeconds[i];
  exactSeconds.push(prior===null||(!constant(a,b)&&a.interpolation==='linear-bpm')?null:prior.add(exactDelta(a,b,b.beat.sub(a.beat))));
 }
 const map=Object.freeze({format:FORMAT,startSeconds:str(start),points:Object.freeze(points.map(p=>Object.freeze({beat:str(p.beat),bpm:str(p.bpm),interpolation:p.interpolation})))});
 cache.set(map,{points,exactSeconds,numeric:null});return map;
}
export function createTempoMap(spec){return build(spec);}
export function createConstantTempoMap(bpm,{beat=0,seconds=0}={}){return createTempoMap({startSeconds:seconds,points:[{beat,bpm,interpolation:'step'}]});}
export function validateTempoMap(map){
 if(cache.has(map))return map;
 record(map,['format','startSeconds','points']);
 if(map.format!==FORMAT||typeof map.startSeconds!=='string')throw new TypeError('Invalid tempo map version or anchor.');
 return build({startSeconds:map.startSeconds,points:map.points},true);
}
export function serializeTempoMap(map){return JSON.stringify(validateTempoMap(map));}
export function deserializeTempoMap(json){return validateTempoMap(JSON.parse(json));}
function data(map){return cache.get(validateTempoMap(map));}
// Right-continuous selection: the tempo at a knot is the new segment's BPM.
function lastLE(array,target,cmp){
 let lo=0,hi=array.length;
 while(lo<hi){const mid=(lo+hi)>>1;if(cmp(array[mid],target)<=0)lo=mid+1;else hi=mid;}
 return lo-1;
}
const beatIndex=(points,b)=>lastLE(points,b,(p,v)=>p.beat.cmp(v));
function exactAnchor(d,i){const a=d.exactSeconds[i];if(a===null)throw new RangeError('Absolute time after a nonconstant linear BPM segment is not available as an exact fraction.');return a;}
export function beatToSecondsExact(map,beat){
 const d=data(map),x=rat(beat),i=beatIndex(d.points,x);
 if(i<0)return str(d.exactSeconds[0].add(x.sub(d.points[0].beat).mul(d.points[0].period)));
 const a=d.points[i];return str(exactAnchor(d,i).add(exactDelta(a,d.points[i+1],x.sub(a.beat))));
}
function sqrtInteger(n){
 if(n<2n)return n;
 let x=1n<<bigInt(Math.ceil(n.toString(2).length/2));
 while(true){const y=(x+n/x)>>1n;if(y>=x)return x;x=y;}
}
function rationalSqrt(r){
 if(r.num<0n)throw new RangeError('Negative discriminant.');
 const n=sqrtInteger(r.num),d=sqrtInteger(r.den);
 if(n*n!==r.num||d*d!==r.den)throw new RangeError('Inverse requires an irrational square root; use numerical evaluation.');
 return BigRational.from(n,d);
}
export function secondsToBeatExact(map,seconds){
 const d=data(map),s=rat(seconds),known=d.exactSeconds.filter(v=>v!==null),i=lastLE(known,s,(a,b)=>a.cmp(b));
 if(i<0)return str(d.points[0].beat.add(s.sub(known[0]).div(d.points[0].period)));
 const a=d.points[i],b=d.points[i+1],dt=s.sub(known[i]);
 if(dt.num===0n)return str(a.beat);
 if(i===known.length-1&&known.length<d.points.length)throw new RangeError('Exact inverse unavailable after the first nonconstant linear BPM segment.');
 if(constant(a,b))return str(a.beat.add(dt.div(a.period)));
 // Stable quadratic solution x = 2*dt / (p0 + sqrt(p0^2+2*k*dt)).
 const k=b.period.sub(a.period).div(b.beat.sub(a.beat));
 const root=rationalSqrt(a.period.mul(a.period).add(two.mul(k).mul(dt)));
 return str(a.beat.add(two.mul(dt).div(a.period.add(root))));
}
// Signed local interval, exact even after an earlier non-rational ramp, as
// long as no nonconstant linear-BPM portion is crossed.
export function beatSpanSecondsExact(map,start,end){
 const d=data(map);let a=rat(start),b=rat(end),sign=one,total=zero;
 if(a.cmp(b)>0){[a,b]=[b,a];sign=one.neg();}
 while(a.cmp(b)<0){
  const i=beatIndex(d.points,a),p=d.points[Math.max(0,i)],next=d.points[i+1];
  const stop=next&&next.beat.cmp(b)<0?next.beat:b;
  if(i<0)total=total.add(stop.sub(a).mul(p.period));
  else total=total.add(exactDelta(p,next,stop.sub(p.beat)).sub(exactDelta(p,next,a.sub(p.beat))));
  a=stop;
 }
 return str(total.mul(sign));
}
export function tempoAtBeatExact(map,beat){
 const d=data(map),x=rat(beat),i=beatIndex(d.points,x);
 if(i<0)return str(d.points[0].bpm);
 const a=d.points[i],b=d.points[i+1];
 if(constant(a,b))return str(a.bpm);
 const u=x.sub(a.beat).div(b.beat.sub(a.beat));
 return str(a.interpolation==='linear-bpm'?a.bpm.add(b.bpm.sub(a.bpm).mul(u)):sixty.div(a.period.add(b.period.sub(a.period).mul(u))));
}
const number=r=>evaluateRhythmValue(str(r));
function finite(x,label){if(typeof x!=='number'||!Number.isFinite(x))throw new RangeError(label+' must be a finite number.');return x;}
function displacement(a,b,result){
 if(!Number.isFinite(result)||(b!==0&&(result===a||(b>0?result<a:result>a))))throw new RangeError('Time mapping exceeds numerical coordinate precision.');
 return result===0?0:result;
}
function widthCheck(width,expected,label){
 if(!Number.isFinite(width)||!(width>0)||!Number.isFinite(expected)||!(expected>0)||Math.abs(width/expected-1)>1e-8)throw new RangeError(label+' anchors lose numerical precision; use exact coordinates or a closer origin.');
}
function logRatio(r,q,u){return r*u>-.5?Math.log1p(r*u):Math.log((1-u)+q*u);}
function numericData(map){
 const d=data(map);if(d.numeric)return d.numeric;
 const points=d.points.map(p=>{
  const bpm=number(p.bpm);
  if(bpm<NUMERICAL_BPM_RANGE.min||bpm>NUMERICAL_BPM_RANGE.max)throw new RangeError('BPM outside numerical evaluation envelope; exact APIs remain available.');
  return {beat:number(p.beat),bpm,period:60/bpm,interpolation:p.interpolation};
 });
 const seconds=[number(d.exactSeconds[0])],segments=[];
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],p=d.points[i],q=d.points[i+1];
  const w=b.beat-a.beat;widthCheck(w,number(q.beat.sub(p.beat)),'Beat');
  let kind=constant(p,q)?'step':a.interpolation;
  if(kind!=='step'&&a.bpm===b.bpm)kind='step'; // variation below double precision
  const ratio=b.bpm/a.bpm,r=(b.bpm-a.bpm)/a.bpm;
  let dt;
  if(kind==='step')dt=w*a.period;
  else if(kind==='linear-period')dt=w*(a.period+b.period)/2;
  else dt=w*a.period*(logRatio(r,ratio,1)/r);
  const anchor=d.exactSeconds[i+1],next=anchor===null?seconds[i]+dt:number(anchor);
  widthCheck(next-seconds[i],dt,'Seconds');
  seconds.push(next);segments.push({kind,w,ratio,r,log:kind==='linear-bpm'?logRatio(r,ratio,1):0,p0:a.period,p1:b.period});
 }
 d.numeric={points,seconds,segments};return d.numeric;
}
function fractionAt(seg,u){
 if(seg.kind==='step')return u;
 if(seg.kind==='linear-period')return u*(seg.p0*(2-u)+seg.p1*u)/(seg.p0+seg.p1);
 return logRatio(seg.r,seg.ratio,u)/seg.log;
}
function fractionInverse(seg,f){
 if(seg.kind==='step')return f;
 if(seg.kind==='linear-bpm')return Math.expm1(f*seg.log)/seg.r;
 const scale=Math.max(seg.p0,seg.p1),a=seg.p0/scale,b=seg.p1/scale,w=f*(a+b);
 // Equivalent to a^2+(b-a)*w, but avoids cancellation at a small final period.
 const root=Math.sqrt((1-f)*a*a+f*b*b);
 return w/(a+root);
}
function interpolate(a,b,f){
 const v=f<=.5?a+(b-a)*f:b-(b-a)*(1-f);
 if(!Number.isFinite(f)||!(f>0&&f<1)||!Number.isFinite(v)||!(v>a&&v<b))throw new RangeError('Interior coordinate collapses at numerical precision.');
 return v;
}
function extrapolate(anchor,delta,factor){
 const shift=delta*factor;
 if(delta!==0&&shift===0)throw new RangeError('Time mapping underflow.');
 return displacement(anchor,shift,anchor+shift);
}
export function beatToSeconds(map,beat){
 finite(beat,'Beat');const {points,seconds,segments}=numericData(map),i=lastLE(points,beat,(p,b)=>p.beat-b);
 if(i<0)return extrapolate(seconds[0],beat-points[0].beat,points[0].period);
 if(beat===points[i].beat)return seconds[i];
 if(i===points.length-1)return extrapolate(seconds[i],beat-points[i].beat,points[i].period);
 return interpolate(seconds[i],seconds[i+1],fractionAt(segments[i],(beat-points[i].beat)/segments[i].w));
}
export function secondsToBeat(map,secondsValue){
 finite(secondsValue,'Seconds');const {points,seconds,segments}=numericData(map),i=lastLE(seconds,secondsValue,(a,b)=>a-b);
 if(i<0)return extrapolate(points[0].beat,secondsValue-seconds[0],1/points[0].period);
 if(secondsValue===seconds[i])return points[i].beat;
 if(i===points.length-1)return extrapolate(points[i].beat,secondsValue-seconds[i],1/points[i].period);
 return interpolate(points[i].beat,points[i+1].beat,fractionInverse(segments[i],(secondsValue-seconds[i])/(seconds[i+1]-seconds[i])));
}
export function tempoAtBeat(map,beat){
 finite(beat,'Beat');const {points,segments}=numericData(map),i=lastLE(points,beat,(p,b)=>p.beat-b);
 if(i<0)return points[0].bpm;
 const a=points[i],b=points[i+1],s=segments[i];
 if(!s||s.kind==='step')return a.bpm;
 const u=(beat-a.beat)/s.w;
 return s.kind==='linear-bpm'?a.bpm*(1-u)+b.bpm*u:60/(a.period*(1-u)+b.period*u);
}

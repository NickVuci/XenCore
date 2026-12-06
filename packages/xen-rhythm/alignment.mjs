// Exact rational phase congruences. All rhythms share a beat coordinate;
// these are mathematical reference coincidences, never sounded events.
import {bigInt} from './integer.mjs';
import {canonicalBeat,compareBeats,addBeats} from './temporal.mjs';
import {referencePhases} from './reference.mjs';
import {collectionSelectedLevels,MAX_REFERENCE_GRIDS} from './collection.mjs';
export const MAX_ALIGNMENT_BITS=4096, MAX_ALIGNMENT_WORK=262144, MAX_ALIGNMENT_FAMILIES=16384, MAX_ALIGNMENT_RESULTS=65536, MAX_ALIGNMENT_MEMBERS=262144;
const freeze=Object.freeze,abs=n=>n<0n?-n:n;
function bounded(n){if(abs(n).toString(2).length>MAX_ALIGNMENT_BITS)throw new RangeError('Alignment integer size limit exceeded.');return n;}
function gcd(a,b){a=abs(a);b=abs(b);while(b){[a,b]=[b,a%b];}return a;}
function lcm(a,b){return bounded(a/gcd(a,b)*b);}
function mod(a,m){const r=a%m;return r<0n?r+m:r;}
function floor(a,b){return (a-mod(a,b))/b;}
function ceil(a,b){return -floor(-a,b);}
function ratio(value){
 // Guard raw inputs before canonicalization (existing exact APIs stay unchanged).
 if(typeof value==='string'&&value.length>2*(MAX_ALIGNMENT_BITS+1))throw new RangeError('Alignment rational input size limit exceeded.');
 if(typeof value==='bigint')bounded(value);
 const [n,d]=canonicalBeat(value).split('/').map(BigInt);
 return [bounded(n),bounded(d)];
}
function fraction(n,d){const g=gcd(n,d);return bounded(n/g)+'/'+bounded(d/g);}
function positive(value){const r=ratio(value);if(r[0]<=0n)throw new RangeError('Alignment period must be positive.');return r;}
function limit(n,max,label){if(!Number.isSafeInteger(n)||n<1||n>max)throw new RangeError('Invalid alignment '+label+' limit.');}
function list(input){if(!Array.isArray(input)||input.length>MAX_REFERENCE_GRIDS)throw new RangeError('Invalid alignment source count.');return Array.from(input);}
function inverse(a,m){
 if(m===1n)return 0n;
 let r=m,s=mod(a,m),t=0n,u=1n;
 while(s){const q=r/s;[r,s]=[s,r-q*s];[t,u]=[u,t-q*u];}
 if(r!==1n)throw new Error('Non-coprime reduced congruence.');
 return mod(t,m);
}
// Solve x=a mod m, x=b mod n (positive integer periods), or no solution.
function combine(a,m,b,n){
 const g=gcd(m,n),delta=b-a;
 if(delta%g!==0n)return null;
 const q=n/g,period=lcm(m,n);
 const k=mod(mod(delta/g,q)*inverse(m/g,q),q);
 return {phase:mod(a+m*k,period),period};
}
function scale(r,D){return bounded(r[0]*(D/r[1]));}
function commonDenominator(rs){return rs.reduce((d,r)=>lcm(d,r[1]),1n);}
// Smallest positive common multiple of labelled source periods. Empty -> null.
export function commonRepetitionPeriod(periods){
 const rs=list(periods).map(positive);
 if(!rs.length)return null;
 return fraction(rs.reduce((n,r)=>lcm(n,r[0]),1n),rs.reduce((d,r)=>gcd(d,r[1]),0n));
}
// Intersection of infinite lattices origin + k*period. Canonical phase in [0,P).
export function intersectPeriodicPhases(input){
 const entries=list(input).map(e=>{
  if(!e||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==2||!Object.hasOwn(e,'period')||!Object.hasOwn(e,'origin'))throw new TypeError('Invalid periodic phase specification.');
  return {p:positive(e.period),a:ratio(e.origin)};
 });
 if(!entries.length)return null;
 const D=commonDenominator(entries.flatMap(e=>[e.p,e.a]));
 let m=scale(entries[0].p,D),a=mod(scale(entries[0].a,D),m);
 for(const e of entries.slice(1)){
  const result=combine(a,m,scale(e.a,D),scale(e.p,D));
  if(!result)return null;
  ({phase:a,period:m}=result);
 }
 return freeze({phase:fraction(a,D),period:fraction(m,D)});
}
export function cycleStartAlignment(input,{gridIds}={}){
 const all=collectionSelectedLevels(input),ids=gridIds===undefined?all.map(s=>s.gridId):list(gridIds);
 if(new Set(ids).size!==ids.length||ids.some(id=>!all.some(s=>s.gridId===id)))throw new RangeError('Unknown or duplicate alignment grid ID.');
 return intersectPeriodicPhases(all.filter(s=>ids.includes(s.gridId)).map(s=>({period:s.grid.period,origin:s.grid.origin})));
}
// Coincidence means at least one selected guide from EVERY selected grid,
// not every selected level within a grid. Union levels locally; intersect grids.
// Families have a common labelled repetition period and distinct phase residues.
function plan(input,{selection='all',maxWork=MAX_ALIGNMENT_WORK,maxFamilies=MAX_ALIGNMENT_FAMILIES}={}){
 limit(maxWork,MAX_ALIGNMENT_WORK,'work');limit(maxFamilies,MAX_ALIGNMENT_FAMILIES,'family');
 const sources=collectionSelectedLevels(input,{selection});
 if(!sources.length)return {D:1n,period:null,families:[],sources:[]};
 let work=0;
 const spend=n=>{work+=n;if(work>maxWork)throw new RangeError('Alignment work limit exceeded.');};
 const grids=sources.map(s=>{
  const p=positive(s.grid.period),o=ratio(s.grid.origin);
  const phases=referencePhases(s.grid,{levelIds:s.levelIds}).map(v=>{
   spend(1+v.members.length);
   // Validate individual phase before addition; exact sum checked again.
   ratio(v.phase);
   return {a:ratio(addBeats(s.grid.origin,v.phase)),members:v.members.map(m=>freeze({gridId:s.gridId,phase:v.phase,...m}))};
  });
  return {p,o,phases,gridId:s.gridId};
 });
 const D=commonDenominator(grids.flatMap(s=>[s.p,s.o,...s.phases.map(v=>v.a)]));
 const all=grids.map(s=>({id:s.gridId,origin:scale(s.o,D),period:scale(s.p,D),phases:s.phases.map(v=>({...v,a:scale(v.a,D)}))}));
 const period=all.reduce((m,s)=>lcm(m,s.period),1n);
 let m=all[0].period, families=all[0].phases.map(v=>({a:mod(v.a,m),members:v.members}));
 if(families.length>maxFamilies)throw new RangeError('Alignment family limit exceeded.');
 for(const s of all.slice(1)){
  if(!families.length)break;
  const g=gcd(m,s.period),newPeriod=lcm(m,s.period),buckets=new Map();
  for(const v of s.phases){const key=mod(v.a,g);if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(v);}
  const next=[];
  for(const f of families){
   spend(1);
   for(const v of buckets.get(mod(f.a,g))??[]){
    spend(1+f.members.length+v.members.length);
    const res=combine(f.a,m,v.a,s.period);
    // Bucket congruence guarantees existence; residues are disjoint by construction.
    if(!res)throw new Error('Alignment congruence invariant failed.');
    if(next.length>=maxFamilies)throw new RangeError('Alignment family limit exceeded.');
    next.push({a:res.phase,members:[...f.members,...v.members]});
   }
  }
  m=newPeriod;families=next;
 }
 families.sort((a,b)=>a.a<b.a?-1:a.a>b.a?1:0);
 return {D,period,families,sources:all};
}
export function guideCoincidenceFamilies(input,options={}){
 const p=plan(input,options);
 return freeze({period:p.period===null?null:fraction(p.period,p.D),families:freeze(p.families.map(f=>freeze({phase:fraction(f.a,p.D),members:freeze(f.members)})))});
}
// Scale rational query boundaries to a shared integer domain. No float or ticks
// chosen by the caller, no traversal of past cycles or full common period.
function queryScale(p,values){
 const rs=values.map(ratio),D=commonDenominator([[1n,p.D],...rs]);
 const factor=D/p.D;
 return {D,factor,coordinates:rs.map(r=>scale(r,D)),period:p.period===null?null:bounded(p.period*factor)};
}
function at(p,q,f,k){
 const tick=bounded(f.a*q.factor+k*q.period);
 const beat=fraction(tick,q.D);
 const members=f.members.map(m=>{
  const s=p.sources.find(s=>s.id===m.gridId);
  const cycleIndex=floor(tick-bounded(s.origin*q.factor),bounded(s.period*q.factor)).toString();
  return freeze({...m,cycleIndex});
 });
 return freeze({beat,members:freeze(members)});
}
export function guideCoincidencesInRange(input,start,end,{maxResults=4096,maxMembers=MAX_ALIGNMENT_MEMBERS,...options}={}){
 limit(maxResults,MAX_ALIGNMENT_RESULTS,'result');limit(maxMembers,MAX_ALIGNMENT_MEMBERS,'member');
 const a=ratio(start),b=ratio(end);
 if(compareBeats(fraction(...a),fraction(...b))>0)throw new RangeError('Invalid alignment range.');
 const p=plan(input,options);
 if(!p.families.length)return freeze([]);
 const q=queryScale(p,[start,end]),[lo,hi]=q.coordinates,plans=[];
 let count=0n,members=0n;
 for(const f of p.families){
  const phase=bounded(f.a*q.factor),first=ceil(lo-phase,q.period),last=floor(hi-phase,q.period),n=last-first+1n;
  if(n<=0n)continue;
  count+=n;members+=n*bigInt(f.members.length);
  if(count>bigInt(maxResults)||members>bigInt(maxMembers))throw new RangeError('Alignment range output limit exceeded.');
  plans.push({f,first,last});
 }
 const out=[];
 for(const {f,first,last} of plans)for(let k=first;k<=last;k++)out.push(at(p,q,f,k));
 return freeze(out.sort((a,b)=>compareBeats(a.beat,b.beat)));
}
export function nearestGuideCoincidence(input,beat,{direction='nearest',tie='earlier',...options}={}){
 if(!['nearest','previous','next'].includes(direction)||!['earlier','later'].includes(tie))throw new TypeError('Invalid alignment query policy.');
 ratio(beat);const p=plan(input,options);
 if(!p.families.length)return null;
 const q=queryScale(p,[beat]),target=q.coordinates[0];
 let best=null;
 for(const f of p.families){
  const phase=bounded(f.a*q.factor),prev=floor(target-phase,q.period),next=ceil(target-phase,q.period);
  for(const k of direction==='previous'?[prev]:direction==='next'?[next]:[prev,next]){
   const tick=bounded(phase+k*q.period),d=abs(tick-target);
   if(best===null||d<best.d||(d===best.d&&(tie==='earlier'?tick<best.tick:tick>best.tick)))best={f,k,tick,d};
  }
 }
 return at(p,q,best.f,best.k);
}

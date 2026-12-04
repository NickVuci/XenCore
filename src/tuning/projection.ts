import {BigRational} from '../core/bigRational';
import {InvariantViolationError} from '../core/errors';
import {ExactIntervalValue,intervalValueKey,composeIntervalValues,powerIntervalValue,compareIntervalValues,evaluateIntervalValueCents} from '../core/intervalValue';
import {hzToPitch,pitchToHz} from '../convert/continuousPitch';
import {PitchReference,PitchReferenceCollection,PitchReferenceSelection,SelectedPitchMember,ResolvedPitchPosition,PITCH_REFERENCE_COLLECTION_LIMITS,selectPitchReferenceMembers} from './collection';
// Bounded independent pitch sequences. Exact identity is never inferred from floats.
 export interface PitchProjectionOptions {readonly selection?:PitchReferenceSelection;readonly maxGuides?:number;readonly maxMembers?:number;}
export interface PitchSnapOptions extends PitchProjectionOptions {readonly direction?:'nearest'|'lower'|'higher';readonly tie?:'higher'|'lower';readonly minPitch?:number;readonly maxPitch?:number;}
export interface PitchGuideExactGroup {readonly rootHz:number;readonly interval:ExactIntervalValue;readonly members:readonly ResolvedPitchPosition[];}
export interface ProjectedPitchGuide {readonly pitch:number;readonly hz:number;readonly members:readonly ResolvedPitchPosition[];readonly exactGroups:readonly PitchGuideExactGroup[];readonly coincidence:'single'|'exact'|'numeric';readonly nearCollision:boolean;}
type PpBudget={evaluations:number;terms:number;comparisons:number};
type PpPoint={pitch:number;position:ResolvedPitchPosition};
type PpSeries={selected:SelectedPitchMember;base:ExactIntervalValue;basePitch:number;rootPitch:number;periodCents:number|null;cache:Map<number,PpPoint>}; 
export const PITCH_PROJECTION_LIMITS=Object.freeze({guides:4096,members:16384,evaluations:131072,terms:524288,comparisons:524288,corrections:8});
const ppMaxIndex=PITCH_REFERENCE_COLLECTION_LIMITS.index;
function ppFail(message : string ) : never {throw new InvariantViolationError('Pitch projection: '+message);}
function ppFinite(x : number ){if(!Number.isFinite(x))ppFail('pitch must be finite.');return x;}
function ppLimit(x : number ,max : number ){if(!Number.isSafeInteger(x)||x<1||x>max)ppFail('invalid query limit.');return x;}
function ppOptions(o : PitchProjectionOptions|PitchSnapOptions ,snap : boolean ){
 if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).some(k=>!['selection','maxGuides','maxMembers',...(snap?['direction','tie','minPitch','maxPitch']:[])].includes(k)))ppFail('invalid query options.');
 return {selection:o.selection??'all',maxGuides:ppLimit(o.maxGuides??PITCH_PROJECTION_LIMITS.guides,PITCH_PROJECTION_LIMITS.guides),maxMembers:ppLimit(o.maxMembers??PITCH_PROJECTION_LIMITS.members,PITCH_PROJECTION_LIMITS.members)};
}
function ppBudget() : PpBudget {return {evaluations:0,terms:0,comparisons:0};}
function ppCharge(b : PpBudget ,v : ExactIntervalValue ){if(++b.evaluations>PITCH_PROJECTION_LIMITS.evaluations||(b.terms+=v.terms.length)>PITCH_PROJECTION_LIMITS.terms)ppFail('evaluation work limit exceeded.');}
function ppCompare(b : PpBudget ){if(++b.comparisons>PITCH_PROJECTION_LIMITS.comparisons)ppFail('comparison work limit exceeded.');}
function ppSeries(c : PitchReferenceCollection ,selection : PitchReferenceSelection ,b : PpBudget ) : PpSeries[] {
 const periods=new Map <PitchReference,number|null> ();
 return selectPitchReferenceMembers(c,selection).map(selected=>{
  const r=selected.reference,base=composeIntervalValues(r.origin,selected.member.interval),rootPitch=hzToPitch(r.rootHz);
  ppCharge(b,base);const basePitch=ppFinite(rootPitch+evaluateIntervalValueCents(base));
  let periodCents=periods.get(r);
  if(periodCents===undefined){
   periodCents=r.period===null?null:evaluateIntervalValueCents(r.period);
   if(periodCents!==null&&!(periodCents>0))ppFail('period loses numerical precision.');
   periods.set(r,periodCents);
  }
  return {selected,base,basePitch,rootPitch,periodCents,cache:new Map()};
 });
}
function ppAt(s : PpSeries ,k : number ,b : PpBudget ) : PpPoint {
 const old=s.cache.get(k);if(old)return old;
 const r=s.selected.reference;
 if(!Number.isSafeInteger(k)||Math.abs(k)>ppMaxIndex||r.period===null&&k!==0)ppFail('period index limit exceeded.');
 const interval=k===0?s.base:composeIntervalValues(s.base,powerIntervalValue(r.period ! ,BigRational.from(BigInt(k))));
 ppCharge(b,interval);
 const relative=evaluateIntervalValueCents(interval),pitch=ppFinite(s.rootPitch+relative);
 if(interval.terms.length&&pitch===s.rootPitch)ppFail('distinct interval collapses at reference precision.');
 const point={pitch,position:Object.freeze({...s.selected,rootHz:r.rootHz,periodIndex:BigInt(k),interval})};
 s.cache.set(k,point);return point;
}
function ppPair(a : PpPoint ,z : PpPoint ){
 if(!(a.pitch<z.pitch))ppFail('distinct periodic pitches collapse or reverse at numerical precision.');
}
// Affine log seed is only a locator. Correct against canonical symbolic
// evaluations, including adjacent candidates outside a closed query range.
function ppBracket(s : PpSeries ,target : number ,b : PpBudget ) : number {
 if(s.periodCents===null)ppFail('cannot bracket finite member.');
 let k=Math.max(-ppMaxIndex,Math.min(ppMaxIndex,Math.floor((target-s.basePitch)/s.periodCents)));
 for(let attempt=0;attempt<=PITCH_PROJECTION_LIMITS.corrections;attempt++){
  const cur=ppAt(s,k,b);
  if(cur.pitch>=target){
   if(k===-ppMaxIndex){ppPair(cur,ppAt(s,k+1,b));return k;}
   const prev=ppAt(s,k-1,b);ppPair(prev,cur);
   if(prev.pitch<target){if(k<ppMaxIndex)ppPair(cur,ppAt(s,k+1,b));return k;}
   k--;
  }else{
   if(k===ppMaxIndex){ppPair(ppAt(s,k-1,b),cur);return k+1;}
   const next=ppAt(s,k+1,b);ppPair(cur,next);
   if(next.pitch>=target){if(k+1<ppMaxIndex)ppPair(next,ppAt(s,k+2,b));return k+1;}
   k++;
  }
 }
 ppFail('period bracket correction exceeds numerical precision limit.');
}
function ppGroups(points : PpPoint[] ,maxGuides : number ,b : PpBudget ) : readonly ProjectedPitchGuide[] {
 // Stable sort: collection/inventory declaration order retained at ties.
 points.sort((a,z)=>{ppCompare(b);return a.pitch-z.pitch;});
 const groups : {pitch:number;hz:number;members:ResolvedPitchPosition[];exactGroups:PitchGuideExactGroup[];coincidence:ProjectedPitchGuide['coincidence'];nearCollision:boolean}[] =[];
 const previousByRoot=new Map <number,PpPoint> ();
 let i=0;
 while(i<points.length){
  const first=points[i] ! ,pitch=first.pitch,hz=pitchToHz(pitch);
  const previous=groups[groups.length-1];
  if(previous&&!(hz>previous.hz))ppFail('distinct guide frequencies collapse or reverse at numerical precision.');
  const members : ResolvedPitchPosition[] =[],exact=new Map <string,{rootHz:number;interval:ExactIntervalValue;members:ResolvedPitchPosition[]}> ();
  while(i<points.length&&points[i] ! .pitch===pitch){
   const point=points[i++] ! ,p=point.position,last=previousByRoot.get(p.rootHz);
   if(last){
    ppCompare(b);const cmp=compareIntervalValues(last.position.interval,p.interval);
    if(last.pitch===pitch?cmp!==0:cmp>=0)ppFail('distinct exact pitches collapse or reverse at numerical precision.');
   }
   previousByRoot.set(p.rootHz,point);
   const key=p.rootHz+':'+intervalValueKey(p.interval);let group=exact.get(key);
   if(!group){group={rootHz:p.rootHz,interval:p.interval,members:[]};exact.set(key,group);}
   group.members.push(p);members.push(p);
  }
  if(groups.length>=maxGuides)ppFail('guide count limit exceeded.');
  const nearCollision=!!previous&&pitch-previous.pitch<=8*Number.EPSILON*Math.max(1,Math.abs(pitch),Math.abs(previous.pitch));
  if(nearCollision)previous ! .nearCollision=true;
  groups.push({pitch,hz,members,exactGroups:Array.from(exact.values(),g=>Object.freeze({...g,members:Object.freeze(g.members)})),coincidence:members.length===1?'single':exact.size===1?'exact':'numeric',nearCollision});
 }
 return Object.freeze(groups.map(g=>Object.freeze({...g,members:Object.freeze(g.members),exactGroups:Object.freeze(g.exactGroups)})));
}
// Inclusive numerical cents bounds. The supported signed index domain is
// explicitly finite; positions beyond it are not eligible. Density failure
// is atomic, and is not an instruction to reduce snapping targets.
export function projectPitchReferenceGuides(c : PitchReferenceCollection ,minPitch : number ,maxPitch : number ,options : PitchProjectionOptions ={}) : readonly ProjectedPitchGuide[] {
 ppFinite(minPitch);ppFinite(maxPitch);if(minPitch>maxPitch)ppFail('invalid pitch range.');
 const o=ppOptions(options,false),b=ppBudget(),series=ppSeries(c,o.selection,b);
 const spans : {s:PpSeries;lo:number;hi:number}[] =[];let count=0;
 for(const s of series){
  let lo=0,hi=0;
  if(s.periodCents===null){const p=ppAt(s,0,b).pitch;if(p<minPitch||p>maxPitch)continue;}
  else{
   lo=ppBracket(s,minPitch,b);if(lo>ppMaxIndex)continue;
   const end=ppBracket(s,maxPitch,b);
   hi=end>ppMaxIndex?ppMaxIndex:ppAt(s,end,b).pitch===maxPitch?end:end-1;
   if(hi<lo)continue;
  }
  if((count+=hi-lo+1)>o.maxMembers)ppFail('qualified member count limit exceeded.');
  spans.push({s,lo,hi});
 }
 const points : PpPoint[] =[];
 for(const {s,lo,hi} of spans){
  let previous : PpPoint|undefined ;
  for(let k=lo;k<=hi;k++){
   const p=ppAt(s,k,b);if(previous)ppPair(previous,p);
   if(p.pitch<minPitch||p.pitch>maxPitch)ppFail('range projection loses numerical precision.');
   points.push(p);previous=p;
  }
 }
 return ppGroups(points,o.maxGuides,b);
}
// At most two candidates per selected member, independent of viewport density.
// Direction refers to the original requested pitch, not the clamped target.
export function snapPitchReference(c : PitchReferenceCollection ,pitch : number ,options : PitchSnapOptions ={}) : ProjectedPitchGuide|null {
 ppFinite(pitch);const o=ppOptions(options,true),direction=options.direction??'nearest',tie=options.tie??'higher';
 if(!['nearest','lower','higher'].includes(direction)||!['higher','lower'].includes(tie))ppFail('invalid snap direction or tie policy.');
 const min=options.minPitch===undefined?-Infinity:ppFinite(options.minPitch),max=options.maxPitch===undefined?Infinity:ppFinite(options.maxPitch);
 if(min>max)ppFail('invalid snap range.');
 const b=ppBudget(),series=ppSeries(c,o.selection,b);
 if(direction==='lower'&&pitch<min||direction==='higher'&&pitch>max)return null;
 const target=Math.max(min,Math.min(max,pitch)),points : PpPoint[] =[];
 for(const s of series){
  const k=s.periodCents===null?0:ppBracket(s,target,b);
  const indices=s.periodCents===null?[0]:[k-1,k].filter(i=>i>=-ppMaxIndex&&i<=ppMaxIndex);
  for(const index of indices){
   const p=ppAt(s,index,b);
   if(p.pitch<min||p.pitch>max||direction==='lower'&&p.pitch>pitch||direction==='higher'&&p.pitch<pitch)continue;
   if(points.length>=o.maxMembers)ppFail('qualified member count limit exceeded.');
   points.push(p);
  }
 }
 // Candidate groups may outnumber visible guides. maxGuides bounds the
 // candidate groups, not the single returned winner.
 const groups=ppGroups(points,o.maxGuides,b);
 let low : ProjectedPitchGuide|undefined ,high : ProjectedPitchGuide|undefined ;
 for(const g of groups){if(g.pitch<=pitch)low=g;if(high===undefined&&g.pitch>=pitch)high=g;}
 if(direction==='lower')return low??null;
 if(direction==='higher')return high??null;
 if(!low)return high??null;if(!high)return low;
 const dl=pitch-low.pitch,dh=high.pitch-pitch;
 return dl<dh||dl===dh&&tie==='lower'?low:high;
}

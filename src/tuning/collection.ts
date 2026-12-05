import {BigRational} from '../core/bigRational';
import {InvariantViolationError} from '../core/errors';
import {makeRationalExpr} from '../core/types';
import {ExactIntervalValue,normalizeIntervalValue,intervalValueKey,composeIntervalValues,powerIntervalValue,equalIntervalValues} from '../core/intervalValue';
import {TuningReference,isTuningReference} from './reference';
import {ExactScale,ExactScaleMode,ScaleProvenance,exactScalePeriod} from '../scales/exactScale';
// Concurrent immutable pitch references. No viewport, snap or musical event state.
 export interface PitchReferenceMember {readonly id:string;readonly interval:ExactIntervalValue;readonly acousticDegreeId?:string;readonly provenance?:ScaleProvenance;}
export interface PitchReference {readonly id:string;readonly rootHz:number;readonly origin:ExactIntervalValue;readonly period:ExactIntervalValue|null;readonly members:readonly PitchReferenceMember[];readonly source:{readonly kind:'tuning';readonly tuning:TuningReference}|{readonly kind:'scale';readonly scale:ExactScale|ExactScaleMode};}
export interface PitchReferenceCollection {readonly format:'xen-pitch-reference-collection-v1';readonly references:readonly PitchReference[];}
export interface QualifiedPitchMember {readonly referenceId:string;readonly memberId:string;}
export interface QualifiedPitchPosition extends QualifiedPitchMember {readonly periodIndex:bigint;}
export type PitchReferenceSelection='all'|'none'|readonly QualifiedPitchMember[];
export interface ResolvedPitchPosition extends QualifiedPitchPosition {readonly reference:PitchReference;readonly member:PitchReferenceMember;readonly interval:ExactIntervalValue;readonly rootHz:number;}
export interface SelectedPitchMember extends QualifiedPitchMember {readonly reference:PitchReference;readonly member:PitchReferenceMember;} 
export const PITCH_REFERENCE_COLLECTION_LIMITS=Object.freeze({references:32,members:4096,terms:16384,index:1000000,positions:4096});
export const PITCH_REFERENCE_COLLECTION_FORMAT='xen-pitch-reference-collection-v1' as const ;
const pcReferences=new WeakSet <PitchReference> (),pcCollections=new WeakSet <PitchReferenceCollection> ();
const pcOne=normalizeIntervalValue(makeRationalExpr(BigRational.from(1n)));
function pcFail(message : string ) : never {throw new InvariantViolationError('Pitch reference collection: '+message);}
function pcId(id : unknown ) : string {if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))pcFail('invalid identity.');return id;}
function pcRecord(o : unknown ,keys : readonly string[] ){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(o,k)))pcFail('invalid qualified identity fields.');}
function pcIndex(i : bigint ){const max=BigInt(PITCH_REFERENCE_COLLECTION_LIMITS.index);if(typeof i!=='bigint'||i < -max||i>max)pcFail('period index limit exceeded.');return i;}
function pcRoot(hz : number ){if(!Number.isFinite(hz)||hz<=0)pcFail('reference frequency must be finite and positive.');return hz;}
function pcCheckRef(r : PitchReference ){if(!pcReferences.has(r))pcFail('expected validated pitch reference.');return r;}
function pcCheckCollection(c : PitchReferenceCollection ){if(!pcCollections.has(c))pcFail('expected validated pitch reference collection.');return c;}
function pcStore(r : PitchReference ) : PitchReference {
 pcId(r.id);pcRoot(r.rootHz);intervalValueKey(r.origin);
 const result=Object.freeze({...r,source:Object.freeze(r.source),members:Object.freeze(r.members.map(m=>Object.freeze(m)))});
 pcReferences.add(result);return result;
}
export function createTuningPitchReference(id : string ,tuning : TuningReference ,origin : ExactIntervalValue =pcOne) : PitchReference {
 if(!isTuningReference(tuning))pcFail('expected validated tuning reference.');
 return pcStore({id,rootHz:tuning.rootHz,origin,period:tuning.period,members:tuning.members,source:{kind:'tuning',tuning}});
}
// A scale or modal view retains its exact origin; the caller supplies the
// numerical frequency anchor. Each source occurrence remains selectable,
// even where several nominal members share an acoustic degree.
export function createScalePitchReference(id : string ,scale : ExactScale|ExactScaleMode ,rootHz : number ) : PitchReference {
 const period=exactScalePeriod(scale);
 const members=scale.degrees.flatMap(d=>d.provenance.map(p=>({id:p.id,interval:d.interval,acousticDegreeId:d.id,provenance:p})));
 return pcStore({id,rootHz,origin:scale.origin,period,members,source:{kind:'scale',scale}});
}
export function createPitchReferenceCollection(references : readonly PitchReference[] =[]) : PitchReferenceCollection {
 if(!Array.isArray(references)||references.length>PITCH_REFERENCE_COLLECTION_LIMITS.references)pcFail('reference count limit exceeded.');
 const ids=new Set <string> ();let members=0,terms=0;
 const refs=Array.from(references,(r : PitchReference )=>{
  pcCheckRef(r);if(ids.has(r.id))pcFail('duplicate reference identity.');ids.add(r.id);
  members+=r.members.length;terms+=r.origin.terms.length+(r.period?.terms.length??0);
  for(const m of r.members)terms+=m.interval.terms.length;
  if(members>PITCH_REFERENCE_COLLECTION_LIMITS.members||terms>PITCH_REFERENCE_COLLECTION_LIMITS.terms)pcFail('aggregate inventory limit exceeded.');
  return r;
 });
 const c=Object.freeze({format:PITCH_REFERENCE_COLLECTION_FORMAT,references:Object.freeze(refs)});pcCollections.add(c);return c;
}
export function isPitchReferenceCollection(value : unknown ) : value is PitchReferenceCollection {return typeof value==='object'&&value!==null&&pcCollections.has(value as PitchReferenceCollection );}
export function withPitchReference(c : PitchReferenceCollection ,r : PitchReference ) : PitchReferenceCollection {
 pcCheckCollection(c);pcCheckRef(r);const old=c.references.find(x=>x.id===r.id);
 if(old===r)return c;
 return createPitchReferenceCollection(old?c.references.map(x=>x.id===r.id?r:x):[...c.references,r]);
}
export function removePitchReference(c : PitchReferenceCollection ,id : string ) : PitchReferenceCollection {
 pcCheckCollection(c);pcId(id);if(!c.references.some(r=>r.id===id))pcFail('unknown reference identity.');
 return createPitchReferenceCollection(c.references.filter(r=>r.id!==id));
}
export function qualifiedPitchMemberKey(member : QualifiedPitchMember ) : string {
 pcRecord(member,['referenceId','memberId']);return pcId(member.referenceId)+':'+pcId(member.memberId);
}
export function qualifiedPitchPositionKey(position : QualifiedPitchPosition ) : string {
 pcRecord(position,['referenceId','memberId','periodIndex']);return qualifiedPitchMemberKey({referenceId:position.referenceId,memberId:position.memberId})+':'+pcIndex(position.periodIndex);
}
function pcFind(c : PitchReferenceCollection ,position : QualifiedPitchMember ) : SelectedPitchMember {
 const reference=c.references.find(r=>r.id===position.referenceId);if(!reference)pcFail('unknown reference identity.');
 const member=reference.members.find(m=>m.id===position.memberId);if(!member)pcFail('unknown member identity.');
 return Object.freeze({referenceId:reference.id,memberId:member.id,reference,member});
}
// Independent consumers can use different selections; no visibility or snap
// preference is stored here. Explicit lists validated, returned in collection order.
export function selectPitchReferenceMembers(c : PitchReferenceCollection ,selection : PitchReferenceSelection ='all') : readonly SelectedPitchMember[] {
 pcCheckCollection(c);if(selection==='none')return Object.freeze([]);
 const keys=new Set <string> ();
 if(selection!=='all'){
  if(!Array.isArray(selection)||selection.length>PITCH_REFERENCE_COLLECTION_LIMITS.members)pcFail('invalid selection or selection limit exceeded.');
  for(const s of selection){const key=qualifiedPitchMemberKey(s);if(keys.has(key))pcFail('duplicate selected member.');pcFind(c,s);keys.add(key);}
 }
 const out : SelectedPitchMember[] =[];
 for(const reference of c.references)for(const member of reference.members){
  if(selection!=='all'&&!keys.has(reference.id+':'+member.id))continue;
  out.push(Object.freeze({referenceId:reference.id,memberId:member.id,reference,member}));
 }
 return Object.freeze(out);
}
export function resolvePitchReferencePosition(c : PitchReferenceCollection ,position : QualifiedPitchPosition ) : ResolvedPitchPosition {
 pcCheckCollection(c);qualifiedPitchPositionKey(position);const found=pcFind(c,position),r=found.reference,k=position.periodIndex;
 if(r.period===null&&k!==0n)pcFail('finite reference has no repetition.');
 const relative=k===0n?found.member.interval:composeIntervalValues(found.member.interval,powerIntervalValue(r.period ! ,BigRational.from(k)));
 return Object.freeze({...found,periodIndex:k,rootHz:r.rootHz,interval:composeIntervalValues(r.origin,relative)});
}
// Equality of root-relative exact values under the same numerical anchor.
// Different numerical anchors are explicitly indeterminate at this layer.
export function comparePitchReferenceValue(c : PitchReferenceCollection ,a : QualifiedPitchPosition ,b : QualifiedPitchPosition ) : boolean|null {
 const x=resolvePitchReferencePosition(c,a),y=resolvePitchReferencePosition(c,b);
 return x.rootHz===y.rootHz?equalIntervalValues(x.interval,y.interval):null;
}
// Batch resolution is bounded and atomic. No numerical evaluation or
// accidental loss of qualified identities at coincident pitches.
export function resolvePitchReferencePositions(c : PitchReferenceCollection ,positions : readonly QualifiedPitchPosition[] ) : readonly ResolvedPitchPosition[] {
 pcCheckCollection(c);
 if(!Array.isArray(positions)||positions.length>PITCH_REFERENCE_COLLECTION_LIMITS.positions)pcFail('position count limit exceeded.');
 const keys=new Set <string> ();let terms=0;
 return Object.freeze(Array.from(positions,(p : QualifiedPitchPosition )=>{
  const key=qualifiedPitchPositionKey(p);if(keys.has(key))pcFail('duplicate qualified position.');keys.add(key);
  const out=resolvePitchReferencePosition(c,p);if((terms+=out.interval.terms.length)>PITCH_REFERENCE_COLLECTION_LIMITS.terms)pcFail('aggregate position term limit exceeded.');
  return out;
 }));
}

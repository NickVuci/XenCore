import {InvariantViolationError} from '../core/errors';
import {ExactIntervalValue,intervalValueKey,equalIntervalValues,evaluateIntervalValueCents} from '../core/intervalValue';
import {hzToPitch,pitchToHz} from '../convert/continuousPitch';
import {PitchReferenceCollection,QualifiedPitchPosition,isPitchReferenceCollection,qualifiedPitchPositionKey,resolvePitchReferencePosition} from './collection';

// Stable root identities are independent of reference inventories.
 export interface PitchRoot {readonly id:string;readonly hz:number;}
export interface PitchIdentityContext {readonly roots:readonly PitchRoot[];readonly collection:PitchReferenceCollection;readonly bindings:readonly {readonly referenceId:string;readonly rootId:string}[];}
export type MusicalPitchIdentity={readonly kind:'absolute';readonly pitch:number}|{readonly kind:'interval';readonly rootId:string;readonly interval:ExactIntervalValue}|{readonly kind:'degree';readonly position:QualifiedPitchPosition};
export interface ResolvedMusicalPitch {readonly identity:MusicalPitchIdentity;readonly pitch:number;readonly hz:number;readonly rootId:string|null;readonly interval:ExactIntervalValue|null;}

const piContexts=new WeakSet<PitchIdentityContext>(),piIdentities=new WeakSet<MusicalPitchIdentity>();
export const PITCH_IDENTITY_LIMITS=Object.freeze({roots:64,offsets:4096});
function piFail(message:string):never{throw new InvariantViolationError('Pitch identity: '+message);}
function piId(id:string){if(typeof id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id))piFail('invalid ID.');return id;}
function piHz(hz:number){if(!Number.isFinite(hz)||hz<=0)piFail('invalid root frequency.');return hz;}
export function createPitchIdentityContext(roots:readonly PitchRoot[],collection:PitchReferenceCollection,bindings:PitchIdentityContext['bindings']):PitchIdentityContext{
 if(!isPitchReferenceCollection(collection)||!Array.isArray(roots)||roots.length>PITCH_IDENTITY_LIMITS.roots||!Array.isArray(bindings)||bindings.length!==collection.references.length)piFail('invalid context or limits.');
 const ids=new Map<string,number>();
 const rs=Array.from(roots,(r:PitchRoot)=>{piId(r.id);piHz(r.hz);if(ids.has(r.id))piFail('duplicate root ID.');ids.set(r.id,r.hz);return Object.freeze({id:r.id,hz:r.hz});});
 const seen=new Set<string>();
 const bs=Array.from(bindings,(b:PitchIdentityContext['bindings'][number])=>{const ref=collection.references.find(r=>r.id===b.referenceId);if(!ref||seen.has(b.referenceId)||ids.get(b.rootId)!==ref.rootHz)piFail('invalid reference root binding.');seen.add(b.referenceId);return Object.freeze({referenceId:b.referenceId,rootId:b.rootId});});
 const c=Object.freeze({roots:Object.freeze(rs),collection,bindings:Object.freeze(bs)});piContexts.add(c);return c;
}
function piStore(a:MusicalPitchIdentity):MusicalPitchIdentity{const v=Object.freeze(a);piIdentities.add(v);return v;}
export function absolutePitchIdentity(pitch:number){if(!Number.isFinite(pitch))piFail('invalid absolute pitch.');piHz(pitchToHz(pitch));return piStore({kind:'absolute',pitch});}
export function intervalPitchIdentity(rootId:string,interval:ExactIntervalValue){piId(rootId);intervalValueKey(interval);return piStore({kind:'interval',rootId,interval});}
export function degreePitchIdentity(position:QualifiedPitchPosition){qualifiedPitchPositionKey(position);return piStore({kind:'degree',position:Object.freeze({...position})});}
function piExact(c:PitchIdentityContext,a:MusicalPitchIdentity):{root:PitchRoot;interval:ExactIntervalValue}|null{
 if(!piContexts.has(c)||!piIdentities.has(a))piFail('expected validated context and identity.');
 if(a.kind==='absolute')return null;
 const position=a.kind==='degree'?resolvePitchReferencePosition(c.collection,a.position):null;
 const rootId=a.kind==='interval'?a.rootId:c.bindings.find(b=>b.referenceId===a.position.referenceId)?.rootId;
 const root=c.roots.find(r=>r.id===rootId);if(!root)piFail('unresolved root.');
 return {root,interval:a.kind==='interval'?a.interval:position!.interval};
}
export function resolveMusicalPitch(c:PitchIdentityContext,a:MusicalPitchIdentity):ResolvedMusicalPitch{
 const exact=piExact(c,a);
 if(a.kind==='absolute')return Object.freeze({identity:a,pitch:a.pitch,hz:piHz(pitchToHz(a.pitch)),rootId:null,interval:null});
 const {root,interval}=exact!;
 const relative=evaluateIntervalValueCents(interval),base=hzToPitch(root.hz),pitch=base+relative;
 if(!Number.isFinite(pitch)||interval.terms.length&&(pitch===base||Math.abs((pitch-base)-relative)>Math.max(1e-12,Math.abs(relative)*1e-9)))piFail('pitch loses numerical precision.');
 const hz=piHz(pitchToHz(pitch));
 if(Math.abs(hzToPitch(hz)-pitch)>1e-8)piFail('frequency round trip loses numerical precision.');
 return Object.freeze({identity:a,pitch,hz,rootId:root.id,interval});
}
export function compareMusicalPitchExact(c:PitchIdentityContext,a:MusicalPitchIdentity,b:MusicalPitchIdentity):boolean|null{
 const x=piExact(c,a),y=piExact(c,b);
 return x!==null&&y!==null&&x.root.id===y.root.id?equalIntervalValues(x.interval,y.interval):null;
}

// Session-only adapter. Never serialize a symbolic collection into a legacy document.
import {isPitchReferenceCollection,selectPitchReferenceMembers,projectPitchReferenceGuides,snapPitchReference} from '../../packages/xen-math/index.mjs';
import {planPitchTranslation,planPitchAnchorQuantization,planPitchKnotRetuning,commitPitchEdit,toAudioEvents} from '../../packages/xen-music/index.mjs';
import {canonicalMusic} from './rhythm-document.mjs';
import {validateReference,visibleGuides,snapPitch,MIN_PITCH,MAX_PITCH} from './reference.mjs';
const sessions=new WeakSet(),plans=new WeakMap();
function selection(c,s){selectPitchReferenceMembers(c,s);return typeof s==='string'?s:Object.freeze(s.map(x=>Object.freeze({referenceId:x.referenceId,memberId:x.memberId})));}
export function createPitchAdapter(collection,{visible='all',targets='all',snapEnabled=false}={}){
 if(!isPitchReferenceCollection(collection)||typeof snapEnabled!=='boolean')throw new TypeError('Invalid pitch adapter.');
 const s=Object.freeze({collection,visible:selection(collection,visible),targets:selection(collection,targets),snapEnabled});sessions.add(s);return s;
}
function checked(s){if(!sessions.has(s))throw new TypeError('Expected validated pitch adapter.');return s;}
export function projectAdapterGuides(s,min,max,limit=128){
 checked(s);
 if(!Number.isFinite(min)||!Number.isFinite(max)||min>max||!Number.isSafeInteger(limit)||limit<1||limit>4096)throw new RangeError('Invalid pitch viewport.');
 try{return Object.freeze({guides:projectPitchReferenceGuides(s.collection,min,max,{selection:s.visible,maxGuides:limit}),dense:false});}
 catch(e){if(!/^Pitch projection: (guide|qualified member) count limit exceeded\.$/.test(e.message))throw e;return Object.freeze({guides:Object.freeze([]),dense:true});}
}
export function snapAdapterPitch(s,pitch,{minPitch=MIN_PITCH,maxPitch=MAX_PITCH,direction='nearest',tie='higher'}={}){
 checked(s);
 if(![pitch,minPitch,maxPitch].every(Number.isFinite)||minPitch>maxPitch)throw new RangeError('Invalid pitch snap bounds.');
 const min=Math.max(minPitch,MIN_PITCH),max=Math.min(maxPitch,MAX_PITCH);
 if(min>max)return null;
 return snapPitchReference(s.collection,pitch,{selection:s.targets,minPitch:min,maxPitch:max,direction,tie});
}
// Legacy values stay numerical; no fabricated symbolic period or qualified ID.
export function projectLegacyPitchGuides(reference,min,max,limit){return visibleGuides(reference,min,max,limit);}
export function snapLegacyPitch(reference,pitch,min,max){return snapPitch(pitch,reference,min,max);}
export function prepareAdapterPitchEdit(doc,s,ids,operation){
 checked(s);
 if(!operation||typeof operation!=='object')throw new TypeError('Invalid pitch operation.');
 const p=canonicalMusic(doc),{kind,...o}=operation;
 let edit;
 if(kind==='translation'){const {deltaCents,...bounds}=o;edit=planPitchTranslation(p,ids,deltaCents,bounds);}
 else if(kind==='anchor-quantization')edit=planPitchAnchorQuantization(p,ids,s.collection,{...o,selection:s.targets});
 else if(kind==='knot-retuning')edit=planPitchKnotRetuning(p,ids,s.collection,{...o,selection:s.targets});
 else throw new RangeError('Unknown pitch operation.');
 const nextMusic=commitPitchEdit(p,edit);
 toAudioEvents(edit.realized);
 // Preserve v1 legacy storage and v2-v4 native anchors; no reference or rhythm mutation.
 const next=nextMusic===p?doc:Object.freeze({...doc,music:edit.realized,...(doc.anchored?{anchored:nextMusic}:{})});
 const plan=Object.freeze({next,edit});plans.set(plan,{doc,s,reference:doc.reference,referenceValues:JSON.stringify(validateReference(doc.reference)),rhythm:doc.rhythm,music:doc.music,anchored:doc.anchored});return plan;
}
export function commitAdapterPitchEdit(doc,s,plan){
 const base=plans.get(plan);
 if(!base||base.doc!==doc||base.s!==s||base.reference!==doc.reference||base.referenceValues!==JSON.stringify(validateReference(doc.reference))||base.rhythm!==doc.rhythm||base.music!==doc.music||base.anchored!==doc.anchored)throw new RangeError('Stale or invalid pitch adapter plan.');
 return plan.next;
}

// B.02.4: explicit document migration, not yet used by the freeform UI.
import {validateAnchoredProject,realizeAnchoredProject,upgradeLegacyProject,ANCHORED_PROJECT_FORMAT} from '../../packages/xen-music/index.mjs';
import {validateReference,DEFAULT_REFERENCE} from './reference.mjs';
import {deserializeWorkstation,serializeWorkstation,WORKSTATION_FORMAT} from './project-file.mjs';
export const ANCHORED_WORKSTATION_FORMAT='xen-workstation-v2';
function document(music,reference){return Object.freeze({music:validateAnchoredProject(music),reference:Object.freeze(validateReference(reference))});}
export function serializeAnchoredWorkstation(music,reference){
 return JSON.stringify({format:ANCHORED_WORKSTATION_FORMAT,...document(music,reference)});
}
export function deserializeAnchoredWorkstation(json){
 if(typeof json!=='string')throw new TypeError('Expected JSON text.');
 const raw=JSON.parse(json);
 if(raw?.format===WORKSTATION_FORMAT||raw?.format==='xen-music-v1'){
  const old=deserializeWorkstation(json);return document(upgradeLegacyProject(old.music),old.reference);
 }
 if(raw?.format===ANCHORED_PROJECT_FORMAT)return document(raw,DEFAULT_REFERENCE);
 if(raw?.format!==ANCHORED_WORKSTATION_FORMAT||Object.keys(raw).length!==3||!Object.hasOwn(raw,'music')||!Object.hasOwn(raw,'reference')||raw.music?.format!==ANCHORED_PROJECT_FORMAT)throw new TypeError('Invalid anchored workstation file.');
 return document(raw.music,raw.reference);
}
// Export an explicitly realized snapshot. Beat anchors and tempo information
// are intentionally lost in this separate v1 file, never in the original.
export function exportRealizedWorkstation(music,reference,warp={}){
 return serializeWorkstation(realizeAnchoredProject(music,warp),reference);
}

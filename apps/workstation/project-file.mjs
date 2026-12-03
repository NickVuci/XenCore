import {validateProject,deserializeProject} from '../../packages/xen-music/index.mjs';
import {validateReference,DEFAULT_REFERENCE} from './reference.mjs';
export const WORKSTATION_FORMAT='xen-workstation-v1';
export function serializeWorkstation(music,reference){
  return JSON.stringify({format:WORKSTATION_FORMAT,music:validateProject(music),reference:validateReference(reference)});
}
export function deserializeWorkstation(json){
  if(typeof json!=='string')throw new TypeError('Expected JSON text.');
  const data=JSON.parse(json);
  if(data?.format==='xen-music-v1')return {music:deserializeProject(json),reference:{...DEFAULT_REFERENCE}};
  if(data?.format!==WORKSTATION_FORMAT||Object.keys(data).length!==3||
    !Object.hasOwn(data,'music')||!Object.hasOwn(data,'reference'))throw new Error('Unsupported workstation project format.');
  return {music:validateProject(data.music),reference:validateReference(data.reference)};
}

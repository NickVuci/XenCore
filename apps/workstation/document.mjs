import {createEditHistory,validateProject,projectPointCount} from '../../packages/xen-music/index.mjs';
import {validateReference} from './reference.mjs';
export const MAX_PROJECT_POINTS=250000;
export function normalizeDocument(value){
  const music=validateProject(value.music);
  if(projectPointCount(music)>MAX_PROJECT_POINTS)throw new RangeError('Project exceeds 250,000 pitch points.');
  const reference=Object.freeze(validateReference(value.reference));
  return Object.freeze({music,reference});
}
export function sameDocument(a,b){
  return a.music===b.music&&Object.keys(a.reference).every(k=>a.reference[k]===b.reference[k]);
}
export function createDocumentHistory(initial,options={}){
  return createEditHistory(initial,{...options,normalize:normalizeDocument,equals:sameDocument});
}

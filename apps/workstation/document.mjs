import {createEditHistory,validateProject,projectPointCount,validateAnchoredProject} from '../../packages/xen-music/index.mjs';
import {realizedMusic} from './rhythm-document.mjs';
import {validateReferenceGrid} from '../../packages/xen-rhythm/index.mjs';
import {validateReference} from './reference.mjs';
export const MAX_PROJECT_POINTS=250000;
export function normalizeDocument(value){
  const anchored=value.anchored?validateAnchoredProject(value.anchored):null;
  const rhythm=value.rhythm?validateReferenceGrid(value.rhythm):null;
  if(rhythm&&!anchored?.tempoMap)throw new RangeError('Rhythmic grid requires a tempo map.');
  const music=anchored?realizedMusic(anchored):validateProject(value.music);
  if(projectPointCount(music)>MAX_PROJECT_POINTS)throw new RangeError('Project exceeds 250,000 pitch points.');
  const reference=Object.freeze(validateReference(value.reference));
  return Object.freeze(anchored?{music,reference,anchored,rhythm}:{music,reference});
}
export function sameDocument(a,b){
  return a.music===b.music&&a.anchored===b.anchored&&a.rhythm===b.rhythm&&Object.keys(a.reference).every(k=>a.reference[k]===b.reference[k]);
}
export function createDocumentHistory(initial,options={}){
  return createEditHistory(initial,{...options,normalize:normalizeDocument,equals:sameDocument});
}

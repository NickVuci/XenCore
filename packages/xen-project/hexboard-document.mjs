// The optional `hexboard` section of xen-workstation-project-v1: the layout that someone has chosen for a tuning of the
// song, so that the same keys play it the next time. It never changes a note. A song where nobody has chosen one is
// written without the section, byte for byte as before it existed.
//
// {"layouts": {"<reference id>": {"steps": 31, "right": -5, "upRight": 3, "shift": -1}}}
//
// `right`, `upRight` and `shift` are those of createHexBoard, and so is `chain`, which only a layout by generators has.
// `steps` is how many steps a period of the tuning had then. With another number the layout would mean something else, so it
// waits until the tuning has that many again.
import {record,reject} from '../xen-music/strict-json.mjs';

export const HEX_LAYOUT_LIMITS=Object.freeze({layouts:256,idLength:128,steps:512,key:999,shift:99999,chain:9});
const FIELDS=['steps','right','upRight','shift'],dangerous=new Set(['__proto__','constructor','prototype']);
const freeze=Object.freeze,validated=new WeakSet();

function whole(n,low,high,path){if(!Number.isSafeInteger(n)||n<low||n>high)reject('NUMBER',path,'expected a whole number between '+low+' and '+high+'.');return n||0;}
function checkLayout(raw,path){
 record(raw,FIELDS,['chain'],path);const {steps,key,shift,chain}=HEX_LAYOUT_LIMITS;
 const out={steps:whole(raw.steps,1,steps,path+'.steps'),right:whole(raw.right,-key,key,path+'.right'),upRight:whole(raw.upRight,-key,key,path+'.upRight'),shift:whole(raw.shift,-shift,shift,path+'.shift'),
  ...(raw.chain===undefined?{}:{chain:whole(raw.chain,-chain,chain,path+'.chain')})};
 if(!out.right&&!out.upRight)reject('RANGE',path,'every key would play the same step.');
 return freeze(out);
}
/** Checks a section and puts it in its one form. Null when it holds nothing, so that it isn't written. */
export function validateHexboard(raw){
 if(raw===null||raw===undefined)return null;
 if(validated.has(raw))return raw;
 record(raw,[],['layouts'],'$.hexboard');const map=raw.layouts??{},path='$.hexboard.layouts';
 if(typeof map!=='object'||Array.isArray(map)||![Object.prototype,null].includes(Object.getPrototypeOf(map)))reject('FIELDS',path,'expected an object map.');
 const ids=Object.keys(map).sort(),layouts={};
 if(ids.length>HEX_LAYOUT_LIMITS.layouts)reject('LIMIT',path,'too many entries (at most '+HEX_LAYOUT_LIMITS.layouts+').');
 for(const id of ids){
  if(dangerous.has(id)||!id||id.length>HEX_LAYOUT_LIMITS.idLength||/[\u0000-\u001f]/.test(id))reject('ID',path,'invalid tuning id.');
  layouts[id]=checkLayout(map[id],path+'['+JSON.stringify(id)+']');
 }
 if(!ids.length)return null;
 const result=freeze({layouts:freeze(layouts)});validated.add(result);return result;
}
/** The layout that a section has for a tuning, as `{right,upRight,shift}`, with a `chain` by generators, or null. */
export function hexLayoutFor(hexboard,referenceId,steps){
 const own=hexboard?.layouts[referenceId];
 return own&&Object.hasOwn(hexboard.layouts,referenceId)&&own.steps===steps?freeze({right:own.right,upRight:own.upRight,shift:own.shift,...(own.chain===undefined?{}:{chain:own.chain})}):null;
}
/**
 * The section with another layout for a tuning, or without one when `layout` is null. `live` are the tunings that the song
 * has now: what it keeps for others is dropped.
 */
export function withHexLayout(hexboard,referenceId,layout,live){
 const layouts={...hexboard?.layouts};if(layout)layouts[referenceId]=layout;else delete layouts[referenceId];
 return validateHexboard({layouts:Object.fromEntries(Object.entries(layouts).filter(([id])=>live.includes(id)))});
}

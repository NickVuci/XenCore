// B.07.3 References: reading and editing rhythmic reference grids. Every edit is built only from the existing xen-rhythm constructors
// and returns one `{kind:'rhythm'}` command, so it goes through the session's
// single validated commit path. Nothing here touches events or the tempo map.
import * as r from '../xen-rhythm/index.mjs';
import {exactNumberText} from './rhythm-rail-model.mjs';

const ROLE_RANK=Object.freeze({cycle:0,meter:1,group:2,pulse:3,subdivision:4});
export const ROLE_ORDER=Object.freeze(Object.keys(ROLE_RANK));
export const ID_PATTERN=/^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
export const MAX_POLY_STREAMS=8, PREVIEW_MARKS=512;

const collection=doc=>doc.rhythm??r.createReferenceCollection([]);
const list=text=>String(text).trim().split(/[\s,]+/).filter(Boolean);
const num=v=>{const [n,d='1']=String(v).split('/');return Number(n)/Number(d);};
const rhythm=(c,label,extra={})=>({command:{kind:'rhythm',rhythm:c},label,...extra});
function entry(doc,id){
 const e=collection(doc).grids.find(g=>g.id===id);
 if(!e)throw new RangeError('Unknown grid “'+id+'”. Choose a grid in the list.');
 return e;
}
/** Signed exact beat text: `-1/3`, `0.5`, `2`. */
export function exactSignedText(text){
 const t=String(text).trim(),neg=t.startsWith('-'),body=neg?t.slice(1).trim():t;
 if(body==='0'||/^0*\.?0+$/.test(body))return '0';
 return (neg?'-':'')+exactNumberText(body);
}
function idCheck(id){
 if(!ID_PATTERN.test(id)||id==='cycle')throw new RangeError('Use an ID that starts with a letter and has only letters, digits, - or _ (not “cycle”).');
 return id;
}
/** The first free ID: `base`, then `base-2`, `base-3` … */
export function uniqueGridId(c,base,taken=[]){
 const used=new Set([...(c?.grids??[]).map(e=>e.id),...taken]);
 if(!used.has(base))return base;
 for(let n=2;;n++){const id=base.slice(0,60)+'-'+n;if(!used.has(id))return id;}
}

// ---- Description --------------------------------------------------------
/** Every level including the implicit cycle, with depth in the parent chain. */
export function gridLevels(grid){
 const depth=new Map([['cycle',0]]);
 return [{id:'cycle',role:'cycle',parentId:null,count:1,depth:0,accents:null,steps:[grid.period]},
  ...grid.levels.map(l=>{const d=(depth.get(l.parentId??'cycle')??0)+1;depth.set(l.id,d);
   return {id:l.id,role:l.role,parentId:l.parentId,count:l.steps.length,depth:d,accents:l.accents,steps:l.steps};})];
}
/**
 * When the grids line up: `common`, the beats after which all of them repeat together, and `starts`, the
 * first beat and the spacing at which their cycle starts coincide (null when they never do).
 */
export function gridAlignment(c){
 const grids=c?.grids??[];
 if(!grids.length)return {common:null,starts:null};
 if(grids.length===1)return {common:grids[0].grid.period,starts:{phase:r.canonicalBeat(0),period:grids[0].grid.period}};
 return {common:r.commonRepetitionPeriod(grids.map(e=>e.grid.period)),starts:r.cycleStartAlignment(c)};
}
/** Field values for the named-grid form, and the levels the form cannot express. */
const plain=s=>s.replace(/\/1$/,'');
/** Split `steps` into consecutive runs whose durations equal each of `spans`. */
function runs(steps,spans){
 const out=[];let i=0;
 for(const span of spans){
  const run=[];let sum='0/1';
  while(i<steps.length&&r.compareBeats(sum,span)<0){run.push(steps[i]);sum=r.addBeats(sum,steps[i++]);}
  if(sum!==r.canonicalBeat(span))return null;
  out.push(run);
 }
 return i===steps.length?out:null;
}
/**
 * Field values for the named-grid form, levels it cannot express (`dropped`),
 * kept levels with unsupported structure (`unsupported`), lost accents, and
 * `exact`: whether Add / replace rebuilds the grid byte-identically.
 */
export function formFromGrid(e){
 const g=e.grid,levels=g.levels,pulse=levels.find(l=>l.id==='pulse'),group=levels.find(l=>l.id==='group');
 const fields={id:e.id,period:plain(g.period),origin:plain(g.origin),weights:plain(g.period),groups:'',subweights:''};
 const kept=new Set();
 if(pulse){
  fields.weights=pulse.steps.map(plain).join(',');kept.add('pulse');
  const grouped=group&&pulse.parentId==='group'?runs(pulse.steps,group.steps):null;
  if(grouped){fields.groups=grouped.map(x=>x.length).join(',');kept.add('group');}
  const sub=levels.find(l=>l.id==='subdivision'&&l.parentId==='pulse'),split=sub?runs(sub.steps,pulse.steps):null;
  if(split){
   const ratios=split.map((parts,i)=>parts.map(s=>plain(divide(s,pulse.steps[i]))).join(','));
   if(ratios.every(x=>x===ratios[0])){fields.subweights=ratios[0];kept.add('subdivision');}
  }
 }
 const unsupported=levels.filter(l=>{
  if(!kept.has(l.id))return false;
  const expected=l.id==='group'?{role:'group',parentId:null}:
   l.id==='pulse'?{role:'pulse',parentId:kept.has('group')?'group':'cycle'}:
   l.id==='subdivision'?{role:'subdivision',parentId:'pulse'}:null;
  return expected&&(l.role!==expected.role||(l.parentId??null)!==expected.parentId);
 }).map(l=>l.id);
 const dropped=levels.map(l=>l.id).filter(id=>!kept.has(id)),unaccented=levels.filter(l=>kept.has(l.id)&&l.accents?.length).map(l=>l.id);
 // The form has no accent fields: accents on a kept level are lost on rebuild.
 // Compare the canonical grid to its form reconstruction to detect any loss.
 let exact=false;
 try{exact=r.serializeReferenceGrid(gridFromForm(fields))===r.serializeReferenceGrid(g);}catch{exact=false;}
 return {fields,dropped,unsupported,unaccented,exact};
}
/** The established Add / replace construction (unchanged since B.02.6), from form field text. */
export function gridFromForm({period,origin,weights,groups,subweights}){
 const list=t=>String(t??'').trim().split(/[\s,]+/).filter(Boolean);
 const pulses=r.subdivideDuration(period,list(weights)),g0=list(groups);
 let g=g0.length?r.createGroupedReferenceGrid({pulses,groups:g0.map(Number),origin}):r.createReferenceGrid({period,origin,levels:[{id:'pulse',role:'pulse',parentId:'cycle',steps:pulses}]});
 const sub=list(subweights);if(sub.length)g=r.appendReferenceSubdivision(g,'pulse',{id:'subdivision',weights:sub});
 return g;
}
function divide(a,b){return r.canonicalBeat(r.scaleBeats(a,invert(b)));}
function invert(b){const [n,d]=r.canonicalBeat(b).split('/');return d+'/'+n;}
/** One exact cycle of boundary marks for a preview strip, by strongest role. */
export function cyclePreview(grid,{maxMarks=PREVIEW_MARKS}={}){
 const phases=r.referencePhases(grid),period=num(grid.period);
 const marks=phases.map(p=>{const role=strongestRole(p.members.map(m=>m.role));return {phase:p.phase,position:num(p.phase)/period,role,levels:p.members.map(m=>m.levelId)};});
 if(marks.length<=maxMarks)return {marks,simplified:false};
 // Keep the coarsest roles that fit; never invent or move a boundary.
 for(let rank=ROLE_ORDER.length-1;rank>=0;rank--){
  const kept=marks.filter(m=>ROLE_RANK[m.role]<rank);
  if(kept.length<=maxMarks)return {marks:kept,simplified:true};
 }
 return {marks:marks.slice(0,1),simplified:true};
}
export function strongestRole(roles){return roles.reduce((a,b)=>ROLE_RANK[b]<ROLE_RANK[a]?b:a,'subdivision');}

// ---- Edits ------------------------------------------------------------------
export function planDuplicate(doc,id){
 const c=collection(doc),e=entry(doc,id),newId=uniqueGridId(c,id);
 return rhythm(r.withReferenceCollectionGrid(c,newId,e.grid),'Duplicate grid',{gridId:newId});
}
export function planRemove(doc,id){
 const c=collection(doc),e=entry(doc,id),levels=gridLevels(e.grid).map(l=>l.id).join(', ');
 return rhythm(r.removeReferenceCollectionGrid(c,id),'Remove rhythmic grid',{confirm:'Remove grid '+id+' (levels '+levels+') and its View, Snap and Click choices? Notes never move.'});
}
/** Equal-span streams: `3:2` over `span` beats adds grids poly3 and poly2. */
export function planPolyrhythm(doc,ratioText,spanText){
 const counts=String(ratioText).trim().split(/\s*[:∶]\s*/).map(s=>/^\d+$/.test(s)?Number(s):NaN);
 if(counts.length<2||counts.length>MAX_POLY_STREAMS||counts.some(n=>!Number.isSafeInteger(n)||n<1||n>r.MAX_CYCLE_STEPS))
  throw new RangeError('Enter a ratio of 2 to '+MAX_POLY_STREAMS+' whole numbers, for example 3:2 or 4:3:2.');
 if(new Set(counts).size!==counts.length)throw new RangeError('Use different counts, for example 3:2.');
 const span=exactNumberText(spanText),c=collection(doc),taken=[];
 const streams=counts.map(count=>{const id=uniqueGridId(c,'poly'+count,taken);taken.push(id);return {id,count};});
 const made=r.createPulseReferenceCollection({period:span,streams});
 let next=c;for(const e of made.grids)next=r.withReferenceCollectionGrid(next,e.id,e.grid);
 return rhythm(next,'Add polyrhythm '+counts.join(':'),{gridIds:taken});
}
export function refinementSpec(mode,text){
 if(mode==='count'){const n=Number(String(text).trim());if(!/^\d+$/.test(String(text).trim()))throw new RangeError('Enter a whole number of equal parts.');return {count:n};}
 if(mode==='countsByStep'){const ns=list(text);if(!ns.length||ns.some(s=>!/^\d+$/.test(s)))throw new RangeError('Enter one whole number per parent step, for example 2,3,2,3.');return {countsByStep:ns.map(Number)};}
 if(mode==='weightsByStep'){const groups=String(text).split(/[|;]/).map(list);if(groups.some(g=>!g.length))throw new RangeError('Separate each parent step’s weights with |, for example 1,1 | 2,1.');return {weightsByStep:groups};}
 if(mode==='weights'){const w=list(text);if(!w.length)throw new RangeError('Enter refinement weights, for example 1,1,1.');return {weights:w};}
 throw new RangeError('Unknown refinement mode.');
}
export function planAddLevel(doc,gridId,parentId,levelId,mode,text){
 const c=collection(doc),e=entry(doc,gridId);
 const g=r.appendReferenceSubdivision(e.grid,parentId.trim(),{id:levelId.trim(),...refinementSpec(mode,text)});
 return rhythm(r.withReferenceCollectionGrid(c,gridId,g),'Append rhythmic subdivision');
}
/** Blank clears; otherwise one nonnegative exact weight per step of the level. */
export function planLevelAccents(doc,gridId,levelId,text){
 const c=collection(doc),e=entry(doc,gridId);
 if(levelId==='cycle')throw new RangeError('The cycle has no accents; choose a level.');
 const level=e.grid.levels.find(l=>l.id===levelId);if(!level)throw new RangeError('Unknown level “'+levelId+'”.');
 const values=list(text),accents=values.length?values.map(v=>v==='0'?'0':exactNumberText(v)):null;
 if(accents&&accents.length!==level.steps.length)throw new RangeError(levelId+' has '+level.steps.length+' steps; enter '+level.steps.length+' accent weights (1 is normal, 2 is accented, 0 is silent).');
 const g=r.createReferenceGrid({period:e.grid.period,origin:e.grid.origin,levels:e.grid.levels.map(l=>l.id===levelId?{...l,accents}:l)});
 return rhythm(r.withReferenceCollectionGrid(c,gridId,g),accents?'Set accents':'Clear accents');
}
/** Exact phase shift of a whole grid (origin moves; spans unchanged). */
export function planShiftGrid(doc,gridId,text){
 const c=collection(doc),e=entry(doc,gridId),shift=exactSignedText(text);
 if(shift==='0')return null;
 return rhythm(r.withReferenceCollectionGrid(c,gridId,r.transformReferenceGrid(e.grid,{shift})),'Shift grid phase');
}
/** Rotate the cycle so the boundary at `phase` becomes its start. */
export function planRotateGrid(doc,gridId,text){
 const c=collection(doc),e=entry(doc,gridId),phase=exactSignedText(text);
 if(phase==='0')return null;
 return rhythm(r.withReferenceCollectionGrid(c,gridId,r.rotateReferenceGrid(e.grid,phase)),'Rotate grid');
}
export {idCheck};

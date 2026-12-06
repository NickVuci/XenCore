// B.07.3 References section of the Rhythm bar: grid list with per-level
// View/Snap/Click selectors, row actions, the selected grid's editor, a cycle
// preview, polyrhythm helper and alignment read-out. Every document change is
// one undoable edit through the host's commit path; selectors stay session
// settings (unchanged semantics, element IDs and data attributes).
import * as M from './rhythm-references-model.mjs';
import {formatExact} from './rhythm-rail-model.mjs';
import {createReferenceGrid,equalReferenceLevel,subdivideReferenceLevel,withReferenceCollectionGrid,removeReferenceCollectionGrid,createGroupedReferenceGrid,appendReferenceSubdivision,subdivideDuration} from '../../packages/xen-rhythm/index.mjs';
import {asReferenceCollection} from './rhythm-document.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const SVG='http://www.w3.org/2000/svg',svgEl=(tag,attrs)=>{const n=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
const TARGET_FIELD={show:'rhythmVisible',snap:'rhythmTargets',click:'rhythmClick'};
const TICK={cycle:24,meter:19,group:19,pulse:14,subdivision:8};

/**
 * @param {object} o
 * @param {()=>object} o.snapshot host snapshot ({value, settings, settingsRevision})
 * @param {(label:string,fn:(doc)=>object)=>boolean} o.edit one undoable edit, errors reported by the host
 * @param {(plan:object,after?:()=>void)=>void} o.run commit a plan, through the rail's inline confirmation when it carries one
 * @param {(kind:string,field:string,next:object[])=>void} o.onTarget session selector change
 * @param {(text:string)=>void} o.onError
 */
export function createRhythmReferences({snapshot,edit,run,onTarget,onError=()=>{}}){
 const doc=()=>snapshot().value;
 const selected=()=>$('rhythm-grid-id').value.trim();
 let listKey=null;

 function message(text,error=false){$('rhythm-ref-message').textContent=text;$('rhythm-ref-message').dataset.error=String(error);if(error&&text)onError(text);}
 function attempt(make,after){
  message('');
  let plan;try{plan=make(doc());}catch(e){message(e.message,true);return;}
  if(!plan){message('No change.');return;}
  run(plan,after);
 }

 // ---- Grid list ------------------------------------------------------------
 function renderList(){
  const s=snapshot(),c=s.value.rhythm,key=[c,s.settingsRevision,selected()];
  if(listKey&&key.every((v,i)=>v===listKey[i]))return;
  listKey=key;
  const root=$('rhythm-targets');root.replaceChildren();
  if(!c||!c.grids.length){root.append(el('p','No grids yet. Choose a metre above, add a polyrhythm, or add a named grid below.',{class:'subtle'}));renderNote();return;}
  const pick=selected();
  for(const e of c.grids){
   const card=el('div',null,{class:'rhythm-grid-card','data-grid':e.id,'data-selected':String(e.id===pick)});
   const head=el('div',null,{class:'rhythm-grid-head'});
   const title=el('button',M.gridSummary(e),{type:'button',class:'rhythm-target-heading','data-grid-action':'edit','data-grid':e.id,'aria-pressed':String(e.id===pick),'aria-label':'Edit grid '+e.id});
   title.addEventListener('click',()=>select(e.id,{focus:false}));
   const dup=el('button','Duplicate',{type:'button','data-grid-action':'duplicate','data-grid':e.id,'aria-label':'Duplicate grid '+e.id});
   dup.addEventListener('click',()=>attempt(d=>M.planDuplicate(d,e.id),()=>{}));
   const rm=el('button','Remove',{type:'button','data-grid-action':'remove','data-grid':e.id,'aria-label':'Remove grid '+e.id});
   rm.addEventListener('click',()=>attempt(d=>M.planRemove(d,e.id)));
   head.append(title,dup,rm);
   card.append(head,el('div',M.levelChain(e.grid),{class:'rhythm-grid-chain subtle'}));
   for(const l of M.gridLevels(e.grid)){
    const lkey=e.id+':'+l.id,row=el('div',null,{class:'rhythm-target-row','data-role':l.role});
    row.append(el('span',l.id,{style:'--depth:'+l.depth}));
    for(const [kind,label] of [['show','View'],['snap','Snap'],['click','Click']]){
     const field=TARGET_FIELD[kind],wrap=el('label'),box=el('input',null,{type:'checkbox'});
     box.checked=s.settings[field].some(p=>p.gridId+':'+p.levelId===lkey);
     box.dataset.gridId=e.id;box.dataset.levelId=l.id;box.dataset.rhythmTarget=kind;box.setAttribute('aria-label',e.id+' '+l.id+' '+label);
     wrap.append(box,document.createTextNode(label));row.append(wrap);
     box.addEventListener('change',()=>{
      const old=snapshot().settings[field],next=old.filter(p=>p.gridId+':'+p.levelId!==lkey);
      if(box.checked)next.push({gridId:e.id,levelId:l.id});
      onTarget(kind,field,next);renderNote();
     });
    }
    card.append(row);
   }
   root.append(card);
  }
  renderNote();
 }
 function renderNote(){
  const s=snapshot(),c=s.value.rhythm,notes=[];
  if(c?.grids.length){
   if(!s.settings.rhythmTargets.length)notes.push('No Snap levels are chosen, so Snap time has no effect.');
   if(!s.settings.rhythmClick.length)notes.push('No Click levels are chosen, so the metronome is silent.');
   if(!s.settings.rhythmVisible.length)notes.push('No View levels are chosen, so no guides are drawn.');
  }
  $('rhythm-target-note').textContent=notes.join(' ');
 }

 // ---- Selected grid editor ---------------------------------------------------
 function renderEditor(){
  const d=doc(),c=d.rhythm,id=selected(),e=c?.grids.find(g=>g.id===id),mapped=!!d.project.tempoMap;
  let state;
  if(!mapped)state='Set a tempo or choose a metre first: grids need a tempo map.';
  else if(e)state='Editing '+e.id+': '+formatExact(e.grid.period)+' beats, origin '+formatExact(e.grid.origin)+' · '+M.levelChain(e.grid)+'.';
  else if(M.ID_PATTERN.test(id)&&id!=='cycle')state='“'+id+'” is a new grid: Add / replace creates it from the fields below.';
  else state='Choose a grid in the list, or enter a new grid ID.';
  $('rhythm-editor-state').textContent=state;
  for(const b of ['rhythm-grid-load','rhythm-accent-apply','rhythm-shift-apply','rhythm-rotate-apply'])$(b).disabled=!e||!mapped;
  for(const b of ['rhythm-poly-add'])$(b).disabled=!mapped;
  // Parent options and accent levels follow the selected grid.
  const levels=e?M.gridLevels(e.grid):[];
  $('rhythm-parent-options').replaceChildren(...levels.map(l=>el('option',null,{value:l.id})));
  const accentLevel=$('rhythm-accent-level'),was=accentLevel.value;
  accentLevel.replaceChildren(...levels.slice(1).map(l=>el('option',l.id+' ('+l.count+' steps)',{value:l.id})));
  if(levels.some(l=>l.id===was))accentLevel.value=was;
  accentLevel.disabled=!e||levels.length<2;
  renderPreview(e);
 }
 function renderPreview(e){
  const svg=$('rhythm-preview');svg.replaceChildren();
  if(!e){svg.setAttribute('aria-label','No grid selected');$('rhythm-preview-note').textContent='';return;}
  const {marks,simplified}=M.cyclePreview(e.grid);
  svg.append(svgEl('line',{x1:0,x2:1000,y1:23.5,y2:23.5,class:'rhythm-preview-base'}));
  for(const m of [...marks,{phase:e.grid.period,position:1,role:'cycle',levels:['cycle']}]){
   const x=Math.min(999.5,Math.max(.5,m.position*1000)),line=svgEl('line',{x1:x,x2:x,y1:24-TICK[m.role],y2:24,class:'rhythm-preview-tick role-'+m.role});
   const t=svgEl('title',{});t.textContent='beat '+formatExact(m.phase)+' · '+m.levels.join(', ');line.append(t);svg.append(line);
  }
  svg.setAttribute('aria-label','One cycle of '+e.id+': '+marks.length+' boundaries over '+formatExact(e.grid.period)+' beats');
  $('rhythm-preview-note').textContent=simplified?'Preview shows the coarser levels only.':'';
 }
 function select(id,{focus=true}={}){
  $('rhythm-grid-id').value=id;listKey=null;message('');renderList();renderEditor();loadAccents();
  if(focus)document.querySelector('#rhythm-targets [data-grid-action="edit"][data-grid="'+CSS.escape(id)+'"]')?.focus({preventScroll:false});
 }
 function loadAccents(){
  const e=doc().rhythm?.grids.find(g=>g.id===selected()),l=e?.grid.levels.find(x=>x.id===$('rhythm-accent-level').value);
  $('rhythm-accents').value=l?.accents?l.accents.map(formatExact).join(','):'';
 }
 $('rhythm-grid-id').addEventListener('input',()=>{listKey=null;message('');renderList();renderEditor();loadAccents();});
 $('rhythm-accent-level').addEventListener('change',loadAccents);
 $('rhythm-grid-load').addEventListener('click',()=>{
  const e=doc().rhythm?.grids.find(g=>g.id===selected());if(!e)return;
  const {fields,dropped,unsupported,unaccented}=M.formFromGrid(e);
  for(const [k,id] of Object.entries({period:'rhythm-period',origin:'rhythm-origin',weights:'rhythm-weights',groups:'rhythm-groups',subweights:'rhythm-subweights'}))$(id).value=fields[k];
  const lost=[dropped.length?'levels '+dropped.join(', ')+' would be dropped':'',unaccented.length?'accents on '+unaccented.join(', ')+' would be cleared':'',unsupported.length?'level roles or parent relationships on '+unsupported.join(', ')+' would change':''].filter(Boolean);
  message(lost.length?'Loaded. Add / replace rebuilds '+e.id+' from these fields, which cannot express everything: '+lost.join('; ')+' (Undo restores the original grid'+(unaccented.length?'; set accents again under Accents':'')+').':'Loaded. Add / replace rebuilds '+e.id+' exactly from these fields.');
 });
 $('rhythm-refinement-mode').replaceChildren(...M.REFINEMENT_MODES.map(m=>el('option',m.label,{value:m.id})));
 $('rhythm-refinement-mode').addEventListener('change',()=>{$('rhythm-refinement').placeholder=M.REFINEMENT_MODES.find(m=>m.id===$('rhythm-refinement-mode').value).placeholder;});
 $('rhythm-accent-apply').addEventListener('click',()=>attempt(d=>M.planAccents(d,selected(),$('rhythm-accent-level').value,$('rhythm-accents').value)));
 $('rhythm-shift-apply').addEventListener('click',()=>attempt(d=>M.planShift(d,selected(),$('rhythm-shift').value)));
 $('rhythm-rotate-apply').addEventListener('click',()=>attempt(d=>M.planRotate(d,selected(),$('rhythm-rotate').value)));
 $('rhythm-poly-add').addEventListener('click',()=>{
  let plan;
  attempt(d=>(plan=M.planPolyrhythm(d,$('rhythm-poly-ratio').value,$('rhythm-poly-span').value)),()=>select(plan.gridIds[0],{focus:false}));
 });
 for(const id of ['rhythm-poly-ratio','rhythm-poly-span','rhythm-accents','rhythm-shift','rhythm-rotate']){
  const button={'rhythm-poly-ratio':'rhythm-poly-add','rhythm-poly-span':'rhythm-poly-add','rhythm-accents':'rhythm-accent-apply','rhythm-shift':'rhythm-shift-apply','rhythm-rotate':'rhythm-rotate-apply'}[id];
  $(id).addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();$(button).click();}});
 }

 // ---- Established forms (behaviour unchanged since B.02.6) -----------------
 const weights=id=>$(id).value.trim().split(/[\s,]+/).filter(Boolean);
 $('rhythm-grid-apply').addEventListener('click',()=>edit('Set main grid',d=>{
  const count=$('rhythm-pulses').valueAsNumber,div=$('rhythm-divisions').valueAsNumber;
  if(!Number.isInteger(count)||count<1||count>16||!Number.isInteger(div)||div<1||div>16)throw new RangeError('Use 1–16 pulses and divisions.');
  const pulse=equalReferenceLevel(count,count,{id:'pulse',parentId:'cycle'}),g=createReferenceGrid({period:count,levels:[pulse]});
  const grid=div===1?g:createReferenceGrid({period:count,levels:[pulse,subdivideReferenceLevel(g,'pulse',{id:'subdivision',weights:Array(div).fill(1)})]});
  return {kind:'rhythm',rhythm:withReferenceCollectionGrid(asReferenceCollection(d.rhythm),'main',grid)};
 }));
 $('rhythm-grid-upsert').addEventListener('click',()=>edit('Add / replace rhythmic grid',d=>{
  const id=$('rhythm-grid-id').value.trim(),period=$('rhythm-period').value.trim(),origin=$('rhythm-origin').value.trim();
  const pulses=subdivideDuration(period,weights('rhythm-weights')),groups=weights('rhythm-groups');
  let g=groups.length?createGroupedReferenceGrid({pulses,groups:groups.map(Number),origin}):createReferenceGrid({period,origin,levels:[{id:'pulse',role:'pulse',parentId:'cycle',steps:pulses}]});
  const sub=weights('rhythm-subweights');
  if(sub.length)g=appendReferenceSubdivision(g,'pulse',{id:'subdivision',weights:sub});
  return {kind:'rhythm',rhythm:withReferenceCollectionGrid(asReferenceCollection(d.rhythm),id,g)};
 }));
 $('rhythm-grid-remove').addEventListener('click',()=>edit('Remove rhythmic grid',d=>({kind:'rhythm',rhythm:removeReferenceCollectionGrid(asReferenceCollection(d.rhythm),$('rhythm-grid-id').value.trim())})));
 $('rhythm-level-add').addEventListener('click',()=>edit('Append rhythmic subdivision',d=>{
  const id=$('rhythm-grid-id').value.trim();
  if(!asReferenceCollection(d.rhythm).grids.some(e=>e.id===id))throw new RangeError('Unknown grid ID.');
  return M.planAddLevel(d,id,$('rhythm-parent').value,$('rhythm-level-id').value,$('rhythm-refinement-mode').value,$('rhythm-refinement').value).command;
 }));

 function sync(){
  const d=doc(),mapped=!!d.project.tempoMap;
  for(const id of ['rhythm-grid-apply','rhythm-grid-upsert','rhythm-grid-remove','rhythm-level-add'])$(id).disabled=!mapped;
  renderList();renderEditor();renderNote();
  $('rhythm-alignment').textContent=M.alignment(d.rhythm).text;
 }
 /** Whole-project replacement: forget the list cache. */
 function reset(){listKey=null;message('');sync();}
 return Object.freeze({sync,reset,select,invalidate:()=>{listKey=null;}});
}

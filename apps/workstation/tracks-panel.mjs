// Tracks menu in the editing strip. Each track groups notes and holds their
// defaults: the tuning drawn and snapped to while it is active, the rhythm
// lane snapped to, and the instrument new notes play with. The active track
// is a view choice (not saved); every other change is one undoable edit.
import * as T from './tracks-document.mjs';
import {projectEventIds} from './pitch-document.mjs';
import {tonalStyleKeys} from './guides-document.mjs';
import {describeTuning,RAIL_TUNING,RAIL_SCALE} from './tuning-rail-model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text,attrs={})=>{const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=text;for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};

/** The pitch pairs a track's tuning stands for (the rail's tuning means its scale when there is one). */
export function tuningPairs(context,key){
 const refs=context?.collection.references??[];
 const ref=key===RAIL_TUNING?refs.find(r=>r.id===RAIL_SCALE)??refs.find(r=>r.id===RAIL_TUNING):refs.find(r=>r.id===key);
 return ref?ref.members.map(m=>({referenceId:ref.id,memberId:m.id})):null;
}

export function createTracksPanel({host,selectedIds,onEdit,onActive,onError=()=>{}}){
 let activeId=T.readTracks(host.snapshot().value.tracks)[0].id,key=null,applied=null;
 const doc=()=>host.snapshot().value;
 const message=(text,error=false)=>{$('tracks-message').textContent=text;$('tracks-message').dataset.error=String(error);if(error&&text)onError(text);};
 function active(){const list=T.readTracks(doc().tracks);return list.find(t=>t.id===activeId)??list[0];}
 // What the active track last applied to drawing and snapping; undo and redo can change it underneath.
 const settings=t=>(t.tuning??'')+'\u0000'+(t.rhythm??'');
 function apply(){const t=active();applied=settings(t);onActive(t);}
 function change(c,label){
  message('');
  try{
   const d=doc(),ids=projectEventIds(d.project);
   if(host.editTracks(t=>T.withTrackChange(t,{...c,eventIds:ids}),label))onEdit(label);
  }catch(e){message(e.message,true);}
  render(true);
 }
 function activate(id){
  if(id===activeId)return;
  activeId=id;render(true);apply();
 }
 function select(label,value,options,onPick){
  const s=el('select',null,{'aria-label':label});
  for(const [v,t] of options)s.append(el('option',t,{value:v}));
  s.value=options.some(([v])=>v===value)?value:'';
  s.addEventListener('change',()=>onPick(s.value||null));
  return s;
 }
 function render(force=false){
  moveButton();
  const d=doc(),list=T.readTracks(d.tracks),next=[d.tracks,d.project,d.project.context,d.rhythm,d.sound,activeId];
  if(!force&&key&&next.every((v,i)=>v===key[i]))return;key=next;
  if(!list.some(t=>t.id===activeId)){activeId=list[0].id;queueMicrotask(()=>apply());}
  else if(applied!==null&&settings(active())!==applied)queueMicrotask(()=>{if(settings(active())!==applied)apply();});
  const c=d.project.context,ids=projectEventIds(d.project);
  const tunings=[['','Any tuning'],...tonalStyleKeys(c).map(k=>[k,(describeTuning(c.collection.references.find(r=>r.id===k))?.label??k)+(k===RAIL_TUNING?' (main)':'')])];
  const lanes=[['','Any lane'],...(d.rhythm?.grids??[]).map(g=>[g.id,'Lane '+g.id])];
  const instruments=[['','Project default'],...Object.values(d.sound?.instruments??{}).map(i=>[i.instanceId,i.name??i.instanceId])];
  $('tracks-active').textContent=active().name;
  $('tracks-list').replaceChildren(...list.map((t,i)=>{
   const row=el('div',null,{class:'track-row','data-track-id':t.id,'data-active':String(t.id===activeId)});
   const pick=el('input',null,{type:'radio',name:'active-track','aria-label':'Edit on '+t.name});pick.checked=t.id===activeId;
   pick.addEventListener('change',()=>activate(t.id));
   const name=el('input',null,{type:'text',value:t.name,maxlength:String(T.TRACK_LIMITS.name),'aria-label':'Name of '+t.name,spellcheck:'false'});
   name.addEventListener('change',()=>change({kind:'rename',id:t.id,name:name.value},'Rename track '+t.name));
   const count=el('span',T.eventsOf(d.tracks,t.id,ids).length+' notes',{class:'subtle track-count'});
   const head=el('div',null,{class:'track-head'});head.append(pick,name,count);
   const defaults=el('div',null,{class:'track-defaults'});
   defaults.append(
    select('Tuning of '+t.name,t.tuning??'',tunings,v=>{change({kind:'set',id:t.id,field:'tuning',value:v},'Tuning of '+t.name);if(t.id===activeId)apply();}),
    select('Rhythm lane of '+t.name,t.rhythm??'',lanes,v=>{change({kind:'set',id:t.id,field:'rhythm',value:v},'Rhythm lane of '+t.name);if(t.id===activeId)apply();}),
    select('Instrument of '+t.name,t.instrument??'',instruments,v=>change({kind:'set',id:t.id,field:'instrument',value:v},'Instrument of '+t.name)));
   const tools=el('div',null,{class:'track-tools'});
   const up=el('button','↑',{type:'button','aria-label':'Move '+t.name+' up'});up.disabled=i===0;up.addEventListener('click',()=>change({kind:'order',id:t.id,delta:-1},'Move track '+t.name+' up'));
   const down=el('button','↓',{type:'button','aria-label':'Move '+t.name+' down'});down.disabled=i===list.length-1;down.addEventListener('click',()=>change({kind:'order',id:t.id,delta:1},'Move track '+t.name+' down'));
   const remove=el('button','Remove',{type:'button','aria-label':'Remove '+t.name,title:'Its notes move to the first track'});remove.disabled=list.length===1;
   remove.addEventListener('click',()=>change({kind:'remove',id:t.id},'Remove track '+t.name));
   tools.append(up,down,remove);
   row.append(head,defaults,tools);return row;
  }));
  moveButton();
 }
 function moveButton(){$('tracks-move').disabled=!selectedIds().size;$('tracks-move').textContent='Move selected notes to '+active().name;}
 $('tracks-add').addEventListener('click',()=>{
  const before=T.readTracks(doc().tracks).map(t=>t.id);
  change({kind:'add',from:active().id},'Add track');
  const added=T.readTracks(doc().tracks).find(t=>!before.includes(t.id));
  if(added)activate(added.id);
 });
 $('tracks-move').addEventListener('click',()=>{
  const ids=[...selectedIds()];if(!ids.length)return;
  change({kind:'move',id:active().id,events:ids},'Move '+ids.length+(ids.length===1?' note':' notes')+' to '+active().name);
 });
 render(true);
 return Object.freeze({sync:()=>render(),render:()=>render(true),active,
  reset:()=>{activeId=T.readTracks(doc().tracks)[0].id;render(true);apply();}});
}

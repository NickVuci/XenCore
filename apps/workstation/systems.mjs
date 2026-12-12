/* eslint-env browser */
import {simpleRhythm} from './simple-rhythm.mjs';
import {readGuides,tonalStyleKeys} from './guides-document.mjs';
import {guideColor} from './guides-panel.mjs';
import {createGuideEditor,describeSystem} from './guide-editor.mjs';
import {tonalStyleKey} from './guides-document.mjs';
import {readLane,signatureLabel,planAddLane} from './rhythm-lanes-model.mjs';

export function installSystems({host,choice,commit,pitch,rhythm,lanes,focus,status}) {
 const $=id=>document.getElementById(id);
 let activePitch=null,activeBeat=null;
 const quick=simpleRhythm(host,rhythm,id=>openBeat(id,true));
 const editor=createGuideEditor({host,commit,onDone:openPitch,onAdvanced:id=>openPitch(id,true)});
 function openPitch(id,advanced=false){
  editor.close();
  if(rhythm.expanded())rhythm.toggle();
  if(!pitch.expanded())pitch.toggle();
  activePitch=id;
  const ref=host.snapshot().value.project.context?.collection.references.find(r=>r.id===id);
  const info=describeSystem(ref);
  if(!advanced&&info&&ref.period)editor.show(info.family,ref);
  refresh();
  const panel=$('tuning-rail-panel');
  panel.scrollTop=0;
 }
 function openBeat(id,advanced=false){
  quick.close();
  if(pitch.expanded())pitch.toggle();
  rhythm.open('references');
  activeBeat=id;
  if(id){
   lanes.select(id,{focus:false});
   if(!advanced&&quick.open(id)){refresh();return;}
   lanes.focusLevels(id);
   $('rhythm-targets').querySelector('[data-selected=true]')?.scrollIntoView({block:'nearest'});
  }
  refresh();
 }
 function control(kind,id,label,action,pressed){
  const b=document.createElement('button');
  b.type='button';b.dataset.action=action;
  b.title=(action==='show'?(pressed?'Hide ':'Show '):(pressed?'Stop snapping to ':'Snap notes to '))+label;
  b.setAttribute('aria-label',(action==='show'?'Show ':'Snap to ')+label+' · '+id);
  b.setAttribute('aria-pressed',String(pressed));
  b.textContent=action==='show'?'Show':'Snap';
  b.onclick=()=>{try{choice(kind,id,action,!pressed);refresh();
    const current=[...$(kind+'-list').querySelectorAll('.guide-card')].find(c=>c.dataset.id===id);
    if(current)$('editing-announcement').textContent=label+' · '+b.textContent+(current.querySelector('[data-action='+action+']').getAttribute('aria-pressed')==='true'?' on':' off');}catch(err){status(err.message,true);}};
  return b;
 }
 function list(kind,entries,active,open,rail){
  const box=$(kind+'-list'),key=JSON.stringify([entries,active]);
  if(box.dataset.key===key)return;
  const prior=box.contains(document.activeElement)?document.activeElement.closest(".guide-card")?.dataset.id:null;
  const action=document.activeElement?.dataset.action;
  box.dataset.key=key;box.replaceChildren();
  for(const [index,{id,label,color,hidden,locked}] of entries.entries()){
   const b=document.createElement('button');
   b.type='button';b.dataset.id=id;b.className='system-tag';
   b.textContent=label.replace(/^(\d+)-EDO$/,'$1edo')+(entries.some((v,i)=>i<index&&v.label===label)?' · '+id:'');b.title=label+' · '+id+(hidden?' · hidden':'');
   b.style.setProperty('--swatch',color);
   b.setAttribute('aria-expanded',String(id===active));
   b.setAttribute('aria-label',b.title);
   b.dataset.muted=String(hidden);
   b.onclick=()=>id===active?rail.toggle():open(id);
   const card=document.createElement('div');
   card.className='guide-card';card.dataset.id=id;card.style.setProperty('--swatch',color);
   card.append(b,control(kind,id,label,'show',!hidden),control(kind,id,label,'snap',locked));
   box.append(card);
   if(prior===id)(action?card.querySelector('[data-action='+action+']'):b).focus({preventScroll:true});
   if(id===active||(!active&&index===entries.length-1&&!prior)){
    box.scrollLeft=card.offsetLeft;
   }
  }
 }
 function refresh(){
  quick.sync();
  const {value:d,settings}=host.snapshot(),c=d.project.context,g=readGuides(d.guides);
  const tones=tonalStyleKeys(c).map((id,i)=>{
   const ref=c.collection.references.find(r=>r.id===id),style=g.tonal[id];
   const belongs=p=>tonalStyleKey(p.referenceId,c)===id;
   return {id,label:describeSystem(ref)?.label??id,color:guideColor(style,i,'tonal'),
    locked:settings.snapSource==='tonal'&&settings.pitchTargets.some(belongs),
    hidden:!!style?.hidden||!settings.pitchVisible.some(belongs)};
  });
  const beats=(d.rhythm?.grids??[]).map(({id,grid},i)=>{
   const lane=readLane(grid),style=g.rhythm[id];
   const visible=settings.rhythmVisible.some(p=>p.gridId===id);
   return {id,locked:$('rhythm-snap').checked&&settings.rhythmTargets.some(p=>p.gridId===id),label:lane?signatureLabel(lane):id,color:guideColor(style,i,'rhythm'),hidden:!$('rhythm-show').checked||!visible||!!style?.hidden};
  });
  if(!pitch.expanded())editor.close();
  else if(editor.editing()&&!c?.collection.references.includes(editor.editing())){
   const ref=c?.collection.references.find(r=>r.id===activePitch),info=describeSystem(ref);
   if(info&&ref.period)editor.show(info.family,ref);else editor.close();
  }
  const a=pitch.expanded()?activePitch:null;
  const selected=tones.find(t=>t.id===a);
  const extra=!!selected&&a!=='tuning';
  $('tuning-rail-panel').classList.toggle('extra-only',extra);
  $('extra-headline').hidden=!extra;
  $('extra-headline').textContent=extra?selected.label:'';
  if(!pitch.expanded()||!selected)activePitch=null;
  if(!rhythm.expanded()||!beats.some(b=>b.id===activeBeat))activeBeat=null;
  for(const row of $('guides-tonal').children)row.classList.toggle('current-guide',!!a&&row.dataset.guideId===a);
  list('pitch',tones,a,openPitch,pitch);
  list('beat',beats,rhythm.expanded()?activeBeat:null,openBeat,rhythm);
 }
 const watch=new MutationObserver(refresh);
 for(const id of ['rhythm-panel','tuning-rail'])watch.observe($(id),{attributes:true,attributeFilter:['data-expanded']});
 watch.observe($('guides-tonal'),{childList:true});
 $('rhythm-show').addEventListener('change',refresh);
 $('rhythm-targets').addEventListener('click',()=>{activeBeat=$('rhythm-grid-id').value;refresh();});
 function addPitch(n){
  $('new-pitch').hidePopover();
  try{
   const previous=host.snapshot().value.project.context;
   pitch.addOctave(n);
   const next=host.snapshot().value.project.context;
   if(next===previous)openPitch(null);
   else if(pitch.expanded())openPitch(tonalStyleKeys(next).find(id=>!tonalStyleKeys(previous).includes(id)));
  }catch(err){status(err.message,true);}
  refresh();
 }
 for(const b of document.querySelectorAll('[data-div]'))b.onclick=()=>addPitch(Number(b.dataset.div));
 $('quick-edo').onsubmit=e=>{e.preventDefault();addPitch(e.target.querySelector('input').valueAsNumber);};
 function addMetre(beats,denominator=4){
  $('new-beat').hidePopover();
  try{
   const plan=planAddLane(host.snapshot().value,{kind:'signature',beats,denominator});
   rhythm.run(plan,()=>{
    if(!$('rhythm-show').checked)$('rhythm-show').click();
    if(rhythm.expanded())openBeat(plan.gridId);
    else lanes.select(plan.gridId,{focus:false});
    refresh();
   });
  }catch(err){status(err.message,true);}
 }
 for(const b of document.querySelectorAll('[data-beats]'))b.onclick=()=>addMetre(Number(b.dataset.beats));
 $('new-metre').onsubmit=e=>{
  e.preventDefault();
  addMetre(e.target.querySelector('input').valueAsNumber,Number(e.target.querySelector('select').value));
 };
 for(const button of $('new-pitch').querySelectorAll('[data-family]'))button.onclick=()=>{
  $('new-pitch').hidePopover();openPitch(null);editor.show(button.dataset.family);
  $('reference-editor').querySelector('input')?.focus({preventScroll:true});
 };
 $('pitch-settings').onclick=()=>{$('new-pitch').hidePopover();openPitch(null);};
 $('more-beat').onclick=()=>{$('new-beat').hidePopover();openBeat(null);};
 $('tempo-shortcut').onclick=()=>{
  if(pitch.expanded())pitch.toggle();
  quick.close();rhythm.open('references');
  $('rhythm-bpm').focus();$('rhythm-bpm').select();
 };
 const primary=$('commands');
 for(const id of ['sound-picker','selection-menu','file-menu','more-menu']){
  const menu=$(id);
  menu.addEventListener('toggle',()=>{
   if(!menu.open&&menu.contains(document.activeElement))menu.querySelector('summary').focus({preventScroll:true});
  });
 }
 const menus=[...primary.querySelectorAll('.editing-strip>details')];
 const pinned=menu=>menu.id==='selection-menu'&&$('pin-edit').checked&&matchMedia('(min-width:1100px)').matches;
 $('view-tools').addEventListener('beforetoggle',e=>{
  if(e.newState!=='open')return;
  for(const other of menus)other.open=false;
  const view=$('view-tools'),width=parseFloat(getComputedStyle(view).width);
  view.style.right=Math.max(8,Math.min(innerWidth-width-8,innerWidth-$('view-menu').getBoundingClientRect().right))+'px';
 });
 for(const id of ['select-all','delete'])$(id).addEventListener('click',()=>{if(!pinned($('selection-menu')))$('selection-menu').open=false;});
 function align(menu){
  if(menu.id==='sound-picker')return;
  const x=menu.querySelector('summary').getBoundingClientRect().left;
  menu.style.setProperty('--menu-x',Math.max(6,Math.min(x,innerWidth-menu.lastElementChild.offsetWidth-8))+'px');
 }
 for(const menu of menus)menu.addEventListener('toggle',()=>{
  if(!menu.open)return;
  if($('status').dataset.error!=='true')$('status').classList.add('quiet');
  if($('view-tools').matches(':popover-open'))$('view-tools').hidePopover();
  for(const other of menus)if(other!==menu)other.open=false;
  align(menu);
 });
 document.addEventListener('pointerdown',e=>{
  for(const menu of menus)if(menu.open&&!pinned(menu)&&(menu.id!=='sound-picker'||primary.contains(e.target))&&!menu.contains(e.target)&&!e.target.closest('dialog,[popover]'))menu.open=false;
 });
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||e.defaultPrevented||e.target.closest('input,select,textarea')||document.querySelector('dialog[open],[popover]:popover-open'))return;
  const menu=menus.find(item=>item.open&&item.id!=='sound-picker');
  if(!menu)return;
  e.preventDefault();e.stopPropagation();menu.open=false;menu.querySelector('summary').focus();
 },true);
 // Use the actual toolbar and footer heights across font sizes and wraps.
 const layout=document.querySelector('.canvas-layout'),footer=document.querySelector('.roll-controls');
 function fit(){

  for(const menu of menus)if(menu.open)align(menu);
  if(document.querySelector('main').classList.contains('canvas-focus'))return;
  const height=window.innerHeight-layout.getBoundingClientRect().top-window.scrollY-footer.offsetHeight-12;
  layout.style.setProperty('--roll-height',height+'px');
 }
 const observer=new ResizeObserver(fit);
 for(const part of [primary,document.querySelector('.primary-strip'),document.querySelector('.editing-strip'),document.querySelector('.mixer-row'),footer])observer.observe(part);
 addEventListener('resize',fit);fit();
 $('view-tools').addEventListener('click',e=>{
  if(e.target.closest('.fit-controls button,#center-playhead'))$('view-tools').hidePopover();
 });
 const focused=()=>document.querySelector('main').classList.contains('canvas-focus');
 document.addEventListener('keydown',e=>{
  if(!focused()||e.key!=='Escape'||document.querySelector(':popover-open'))return;
  e.preventDefault();e.stopImmediatePropagation();focus();
 },true);
 let tap=0;
 $('canvas').addEventListener('pointerdown',e=>{
  if(!e.isPrimary){tap=0;return;}
  if(!focused()||e.clientY>34)return;
  const now=performance.now();
  if(tap&&now-tap<400){e.stopImmediatePropagation();e.preventDefault();focus();tap=0;}
  else tap=now;
 },true);
 refresh();
 return refresh;
}

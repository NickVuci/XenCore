import {readGuides,tonalStyleKeys} from './guides-document.mjs';
import {guideColor} from './guides-panel.mjs';
import {describeTuning} from './tuning-rail-model.mjs';
import {readLane,signatureLabel,planAddLane} from './rhythm-lanes-model.mjs';

export function installSystems({host,pitch,rhythm,lanes,focus,status}) {
 const $=id=>document.getElementById(id);
 const buttons={pitch:$('tuning-rail-toggle'),beat:$('rhythm-rail-toggle')};
 let activePitch=null,activeBeat=null;
 function openPitch(id){
  if(rhythm.expanded())rhythm.toggle();
  if(!pitch.expanded())pitch.toggle();
  activePitch=id;
  refresh();
  const panel=$('tuning-rail-panel');
  panel.scrollTop=0;
 }
 function openBeat(id){
  if(pitch.expanded())pitch.toggle();
  rhythm.open('references');
  activeBeat=id;
  if(id){
   lanes.select(id,{focus:false});
   lanes.focusLevels(id);
   $('rhythm-targets').querySelector('[data-selected=true]')?.scrollIntoView({block:'nearest'});
  }
  refresh();
 }
 buttons.pitch.addEventListener('click',()=>{if(rhythm.expanded())rhythm.toggle();},true);
 buttons.beat.addEventListener('click',()=>{if(pitch.expanded())pitch.toggle();},true);
 function list(kind,entries,active,open,rail){
  const box=$(kind+'-list'),key=JSON.stringify([entries,active]);
  buttons[kind].setAttribute('aria-expanded',String(rail.expanded()));
  if(box.dataset.key===key)return;
  const prior=box.contains(document.activeElement)?document.activeElement.dataset.id:null;
  box.dataset.key=key;box.replaceChildren();
  for(const [index,{id,label,color,hidden}] of entries.entries()){
   const b=document.createElement('button');
   b.type='button';b.dataset.id=id;b.className='system-tag';
   b.textContent=label.replace(/^(\d+)-EDO$/,'$1edo')+(entries.some((v,i)=>i<index&&v.label===label)?' · '+id:'');b.title=label+' · '+id+(hidden?' · hidden':'');
   b.style.setProperty('--swatch',color);
   b.setAttribute('aria-expanded',String(id===active));
   b.setAttribute('aria-label',b.title);
   b.dataset.muted=String(hidden);
   b.onclick=()=>id===active?rail.toggle():open(id);
   box.append(b);
   if(prior===id)b.focus({preventScroll:true});
   if(id===active||(!active&&index===entries.length-1))box.scrollLeft=b.offsetLeft;
  }
 }
 function refresh(){
  const {value:d,settings}=host.snapshot(),c=d.project.context,g=readGuides(d.guides);
  const tones=tonalStyleKeys(c).map((id,i)=>{
   const ref=c.collection.references.find(r=>r.id===id),style=g.tonal[id];
   return {id,label:describeTuning(ref)?.label??id,color:guideColor(style,i,'tonal'),hidden:!!style?.hidden};
  });
  const beats=(d.rhythm?.grids??[]).map(({id,grid},i)=>{
   const lane=readLane(grid),style=g.rhythm[id];
   const visible=settings.rhythmVisible.some(p=>p.gridId===id);
   return {id,label:lane?signatureLabel(lane):id,color:guideColor(style,i,'rhythm'),hidden:!$('rhythm-show').checked||!visible||!!style?.hidden};
  });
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
 for(const b of document.querySelectorAll('[data-beats]'))b.onclick=()=>{
  $('new-beat').hidePopover();
  try{
   const plan=planAddLane(host.snapshot().value,{kind:'signature',beats:Number(b.dataset.beats)});
   rhythm.run(plan,()=>{
    if(!$('rhythm-show').checked)$('rhythm-show').click();
    if(rhythm.expanded())openBeat(plan.gridId);
    else lanes.select(plan.gridId,{focus:false});
    refresh();
   });
  }catch(err){status(err.message,true);}
 };
 $('more-pitch').onclick=()=>{$('new-pitch').hidePopover();openPitch(null);};
 $('more-beat').onclick=()=>{$('new-beat').hidePopover();openBeat(null);};
 // Keep transport, drawing and focus accessible at phone widths.
 const compact=matchMedia('(max-width: 1000px)');
 const doc=document.querySelector('.document-controls'),transport=document.querySelector('.transport');
 const play=transport.querySelector('.transport-buttons'),primary=document.querySelector('.primary-strip');
 function adapt(){
  if(compact.matches){
   primary.append(play);
   $('compact-file').append(doc);
   $('compact-play').append(transport);
  }else{
   $('compact-file').hidePopover();$('compact-play').hidePopover();
   primary.append(doc,transport);transport.prepend(play);
  }
 }
 compact.addEventListener('change',adapt);adapt();
 // Use the actual toolbar and footer heights across font sizes and wraps.
 const layout=document.querySelector('.canvas-layout'),footer=document.querySelector('.status-bar');
 function fit(){
  if(document.querySelector('main').classList.contains('canvas-focus'))return;
  const height=window.innerHeight-layout.getBoundingClientRect().top-window.scrollY-footer.offsetHeight-12;
  layout.style.setProperty('--roll-height',height+'px');
 }
 const observer=new ResizeObserver(fit);
 for(const part of [primary,document.querySelector('.editing-strip'),footer])observer.observe(part);
 addEventListener('resize',fit);fit();
 $('view-tools').addEventListener('click',e=>{
  if(e.target.closest('button'))$('view-tools').hidePopover();
 });
 const focused=()=>document.querySelector('main').classList.contains('canvas-focus');
 document.addEventListener('keydown',e=>{
  if(!focused()||e.key!=='Escape')return;
  e.preventDefault();e.stopImmediatePropagation();focus();
 },true);
 let tap=0;
 $('canvas').addEventListener('pointerdown',e=>{
  if(!focused()||e.clientY>34)return;
  const now=performance.now();
  if(tap&&now-tap<400){e.stopImmediatePropagation();e.preventDefault();focus();tap=0;}
  else tap=now;
 },true);
 refresh();
 return refresh;
}

import {hzToPitch,pitchToHz} from '../../public/xen-tune-core.browser.js';
import {createXenAudioEngine} from '../../packages/xen-audio/index.mjs';
import {createXenTransport} from '../../packages/xen-transport/index.mjs';
import {createProject,createNote,createEvent,addEvent,replaceEvent,shiftedEvent,stretchedEvent,removeEvent,
  findEvent,projectDuration,toAudioEvents,MAX_POINTS} from '../../packages/xen-music/index.mjs';

import {DEFAULT_REFERENCE,validateReference,parsePeriod,displayPeriod,snapPitch,visibleGuides,retuneEvent}
  from './reference.mjs';
import {serializeWorkstation,deserializeWorkstation} from './project-file.mjs';
import {createDocumentHistory,normalizeDocument} from './document.mjs';
import {createRecovery,RECOVERY_KEY} from './recovery.mjs';

const $=id=>document.getElementById(id);
const svg=$('canvas'),grid=$('grid'),events=$('events'),cursor=$('cursor');
const plot={left:82,top:28,right:984,bottom:418,width:902,height:390};
const minPitch=hzToPitch(15),maxPitch=hzToPitch(16000);
const MIN_DURATION=.025;
let project=createProject(), selected=null, tool='note', gesture=null;
let reference={...DEFAULT_REFERENCE};
let view={start:0,span:8,low:hzToPitch(110),range:3600};
let position=0,frame=0;
let loadingRevision=0, durationCache=0, pendingPaint=0;
const MAX_FILE_BYTES=32*1024*1024;
const history=createDocumentHistory({music:project,reference});
let recovery;
function protectUnload(e){e.preventDefault();e.returnValue='';}
function updateDocumentUI(){
  const h=history.snapshot();
  $('undo').disabled=!h.canUndo;$('redo').disabled=!h.canRedo;
  $('document-state').textContent=h.dirty?'Unsaved changes':'No changes since export/load';
  window.removeEventListener('beforeunload',protectUnload);
  if(h.dirty)window.addEventListener('beforeunload',protectUnload);
}
function applyHistory({sync=true}={}){
  const h=history.snapshot();
  project=h.value.music;reference=h.value.reference;durationCache=projectDuration(project);
  if(selected&&!findEvent(project,selected))selected=null;
  if(sync)syncReference();
  updateDocumentUI();
  recovery?.queue(h.value,h.dirty);
}
function assignProject(next,label='Edit'){
  if(history.commit(doc=>({...doc,music:next}),label))applyHistory({sync:false});
}
function changeHistory(direction){
  abortGesture();stopPlayback();
  if(history[direction]()){applyHistory();render();status(direction==='undo'?'Undo.':'Redo.');}
}
function decodeWorkingCopy(json){
  if(typeof json!=='string'||json.length>MAX_FILE_BYTES)throw new RangeError('Project exceeds recovery size limit.');
  const doc=normalizeDocument(deserializeWorkstation(json));
  toAudioEvents(doc.music);
  return doc;
}
function replaceWorkingCopy(next,{dirty=false}={}){
  abortGesture();stopPlayback(true);audio.stopAll();selected=null;
  history.replace(next,{dirty});applyHistory();fitView();
}
function allowReplacement(){
  return !history.snapshot().dirty||window.confirm('Replace the current unsaved project? Export it first if you want to keep it.');
}
const audio=createXenAudioEngine({onError:e=>status('Audio: '+e.message,true)});
const transport=createXenTransport({audio,groupId:'transport',onChange:transportChanged,
  onNotice:()=>status('Playback timing warning: late note resumed at its current pitch.',true)});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ns='http://www.w3.org/2000/svg';
function node(tag,attrs={},text){
  const n=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  if(text!==undefined)n.textContent=text;
  return n;
}
function status(message,error=false){$('status').textContent=message;$('status').dataset.error=String(error);}
function x(t){return plot.left+(t-view.start)/view.span*plot.width;}
function y(p){return plot.bottom-(p-view.low)/view.range*plot.height;}
function timeAt(px){return view.start+(clamp(px,plot.left,plot.right)-plot.left)/plot.width*view.span;}
function pitchAtY(py){return clamp(view.low+(plot.bottom-clamp(py,plot.top,plot.bottom))/plot.height*view.range,minPitch,maxPitch);}
function hz(p){return p===minPitch?15:p===maxPitch?16000:pitchToHz(p);}
function fmt(n){return Number(n.toPrecision(5)).toString();}
function point(e){
  const r=svg.getBoundingClientRect();
  return {x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*440/r.height};
}
function timeStep(span){
  const raw=span/8,b=10**Math.floor(Math.log10(raw)),n=raw/b;
  return b*(n<=1?1:n<=2?2:n<=5?5:10);
}
function syncReference(includeDraft=true){
  if(includeDraft)$('root-hz').value=String(reference.rootHz);
  // Display cents if the ratio cannot be expressed as a finite number.
  let unit=$('period-unit').value;
  try{displayPeriod(reference.periodCents,unit);}catch{unit='cents';$('period-unit').value=unit;}
  if(includeDraft)$('period-value').value=displayPeriod(reference.periodCents,unit);
  previousUnit=unit;
  $('show-guides').checked=reference.showGuides;
  $('pitch-lock').checked=reference.snapEnabled;
}
function changeReference(next,includeDraft=true){
  const validated=validateReference(next);
  abortGesture();
  if(history.commit(doc=>({...doc,reference:validated}),'Pitch reference'))applyHistory({sync:false});
  syncReference(includeDraft);drawGrid();drawEvents();
  status('Reference updated; existing pitches unchanged.');
}
function drawGrid(){
  grid.replaceChildren();
  const step=timeStep(view.span),first=Math.ceil(view.start/step);
  for(let i=0;i<24;i++){
    const t=(first+i)*step;if(t>view.start+view.span+1e-10)break;
    grid.append(node('line',{x1:x(t),x2:x(t),y1:plot.top,y2:plot.bottom,class:'grid-line'}),
      node('text',{x:x(t),y:18,'text-anchor':'middle',class:'tick-label'},fmt(t)+' s'));
  }
  // Numeric Hz axis labels are independent of optional guides.
  for(let i=0;i<=6;i++){
    const p=view.low+view.range*i/6,py=y(p);
    grid.append(node('line',{x1:plot.left,x2:plot.right,y1:py,y2:py,class:'grid-line'}),
      node('text',{x:plot.left-7,y:py+4,'text-anchor':'end',class:'tick-label'},fmt(hz(p))));
  }
  const {guides,dense}=visibleGuides(reference,view.low,view.low+view.range);
  for(const g of guides){
    const py=y(g.pitch),isRoot=g.index===0;
    grid.append(node('line',{x1:plot.left,x2:plot.right,y1:py,y2:py,
      class:'period-guide'+(isRoot?' root-guide':''),'data-period-index':g.index,'data-pitch':g.pitch}));
    // Label only when spacing permits. All guides remain present for hit-free reference.
    if(isRoot||reference.periodCents/view.range*svg.getBoundingClientRect().height*390/440>=18)
      grid.append(node('text',{x:plot.right-5,y:clamp(py-4,plot.top+12,plot.bottom-4),
        'text-anchor':'end',class:'guide-label'},(isRoot?'Root':'P '+g.index)+' · '+fmt(hz(g.pitch))+' Hz'));
  }
  $('guide-info').textContent=dense?'Dense period guides hidden; locking still uses all repetitions.':
    reference.snapEnabled?'Pitch lock on · curve points snap; interpolation remains continuous.':'';
  grid.append(node('path',{d:'M82 28V418H984',fill:'none',class:'axis'}),
    node('text',{x:8,y:18,class:'tick-label'},'Hz'));
  $('view').textContent=fmt(view.start)+'–'+fmt(view.start+view.span)+' s · '+fmt(hz(view.low))+'–'+fmt(hz(view.low+view.range))+' Hz';
}
function eventPath(e){
  const points=e.pitchCurve;
  const coords=points.map(p=>[x(e.start+p.offsetSeconds),y(p.pitch)]);
  const last=points.at(-1);
  if(last.offsetSeconds<e.duration)coords.push([x(e.start+e.duration),y(last.pitch)]);
  return coords.map(([a,b],i)=>(i?'L':'M')+a+' '+b).join(' ');
}
function drawEvents(){
  if(pendingPaint){cancelAnimationFrame(pendingPaint);pendingPaint=0;}
  const fragment=document.createDocumentFragment();
  const preview=gesture?.previewEvent;
  for(const stored of project.events){
    const e=preview?.id===stored.id?preview:stored;
    if(e.start+e.duration<view.start||e.start>view.start+view.span)continue;
    const path=eventPath(e),active=e.id===selected;
    fragment.append(node('path',{d:path,class:'event'+(active?' selected':''),'data-event-id':e.id}));
    if(tool==='select'){
      fragment.append(node('path',{d:path,class:'event-hit','data-hit-id':e.id}));
    }
  }
  if(tool==='select'&&selected){
    const e=preview?.id===selected?preview:findEvent(project,selected);
    if(e){
      const px=x(e.start+e.duration),py=y(e.pitchCurve.at(-1).pitch);
      // Keep the end grip a constant size in CSS pixels, even on narrow screens.
      const bounds=svg.getBoundingClientRect(),w=14*1000/bounds.width,h=22*440/bounds.height;
      fragment.append(node('rect',{x:px-w/2,y:py-h/2,width:w,height:h,rx:2,class:'handle','data-resize-id':e.id}));
    }
  }
  if(gesture?.draft)fragment.append(node('path',{d:eventPath(gesture.draft),class:'event draft'}));
  events.replaceChildren(fragment);
  $('delete').disabled=!selected;
  $('retune').disabled=!selected;
  $('selection').textContent=selected?'Selected: '+(project.events.findIndex(e=>e.id===selected)+1):'No selection';
}
function queueEvents(){if(!pendingPaint)pendingPaint=requestAnimationFrame(()=>{pendingPaint=0;drawEvents();});}
function drawCursor(){
  cursor.replaceChildren();
  if(position>=view.start&&position<=view.start+view.span){
    const px=x(position);
    cursor.append(node('line',{x1:px,x2:px,y1:plot.top,y2:plot.bottom,class:'playhead'}),
      node('path',{d:'M'+(px-5)+' 23H'+(px+5)+'L'+px+' 29Z',fill:'var(--cursor)'}));
  }
  $('position').textContent=position.toFixed(2)+' s';
  $('seek').max=String(Math.max(8,view.start+view.span,durationCache,position));
  $('seek').value=String(position);
}
function render(){drawGrid();drawEvents();drawCursor();}
function transportChanged(info){
  position=info.position;
  const active=info.state==='playing'||info.state==='starting';
  $('play').textContent=active?'Pause':'Play';
  cancelAnimationFrame(frame);drawCursor();
  if(info.reason==='playing'){status('Playing.');frameTick();}
  else if(info.reason==='finished')status('Playback finished.');
  else if(info.reason==='empty')status('Draw a note or curve first.');
  else if(info.reason==='interrupted')status('Audio interrupted. Press Play to resume.',true);
  else if(info.reason==='cancelled')status('Audio cancelled. Press Play to resume.',true);
  else if(info.error)status('Playback: '+info.error.message,true);
}
function stopPlayback(reset=false){
  if(reset)transport.stop();else transport.pause();
}
function frameTick(){
  if(transport.snapshot().state!=='playing')return;
  position=transport.currentPosition();drawCursor();
  frame=requestAnimationFrame(frameTick);
}
async function play(){
  const state=transport.snapshot().state;
  if(state==='playing'||state==='starting'){stopPlayback();status('Paused.');return;}
  if(!durationCache){status('Draw a note or curve first.');return;}
  await transport.play(project);
}
function seek(t){
  const resume=['playing','starting'].includes(transport.snapshot().state);
  void transport.seek(Math.max(0,t),project);
  if(!resume||t>=durationCache)status('Position set.');
}
function abortGesture(){
  if(!gesture)return;
  const g=gesture;gesture=null;g.voice?.release();
  if(svg.hasPointerCapture(g.pointer))svg.releasePointerCapture(g.pointer);
  drawEvents();
}
function beginAudition(g,p){
  if(!$('audition').checked)return;
  try{g.voice=audio.startVoiceHz(hz(p),{groupId:'draw',gain:.10});}
  catch(e){status('Audition: '+e.message,true);}
}
function retune(g,p){
  if(!g.voice)return;
  try{g.voice.retuneHz(hz(p));}catch(e){status('Audition: '+e.message,true);}
}
function freshId(){
  let id;
  do{id=globalThis.crypto?.randomUUID?.()??'event-'+Date.now()+'-'+Math.random().toString(36).slice(2);}
  while(project.events.some(e=>e.id===id));
  return id;
}
function createDraft(g){
  if(g.tool==='note'){
    return createNote({id:g.id,start:Math.min(g.startTime,g.lastTime),
      duration:Math.max(MIN_DURATION,Math.abs(g.lastTime-g.startTime)),pitch:g.startPitch});
  }
  const last=g.points.at(-1);
  return createEvent({id:g.id,start:g.startTime,duration:Math.max(MIN_DURATION,last.offsetSeconds),
    amplitude:.14,pitchCurve:g.points});
}
function updateGesture(e){
  const g=gesture;if(!g||e.pointerId!==g.pointer)return;
  const p=point(e),t=timeAt(p.x),rawPitch=pitchAtY(p.y);
  try{
    const pitch=g.tool==='curve'&&reference.snapEnabled?snapPitch(rawPitch,reference):rawPitch;
    if(g.tool==='note'){g.lastTime=t;g.draft=createDraft(g);}
    else if(g.tool==='curve'){
      const offset=t-g.startTime,last=g.points.at(-1);
      if(offset>last.offsetSeconds&&g.points.length<MAX_POINTS){
        g.points.push({offsetSeconds:offset,pitch});retune(g,pitch);
      }
      g.draft=createDraft(g);
    }else if(g.tool==='move'){
      const low=Math.min(...g.original.pitchCurve.map(p=>p.pitch)),high=Math.max(...g.original.pitchCurve.map(p=>p.pitch));
      let deltaCents=clamp(rawPitch-g.startPitch,minPitch-low,maxPitch-high);
      // A horizontal move or a selection click must not retune the event.
      const verticalPixels=Math.abs(e.clientY-g.clientY);
      if(reference.snapEnabled&&verticalPixels>=2){
        const anchor=g.original.pitchCurve[0].pitch;
        const snapped=snapPitch(anchor+deltaCents,reference,anchor+minPitch-low,anchor+maxPitch-high);
        if(snapped===null)throw new RangeError('No guide can accommodate this contour.');
        deltaCents=snapped-anchor;
      }else if(reference.snapEnabled)deltaCents=0;
      g.previewEvent=shiftedEvent(g.original,{deltaSeconds:Math.max(-g.original.start,t-g.startTime),deltaCents});
      retune(g,g.original.pitchCurve[0].pitch+deltaCents);
    }else if(g.tool==='resize'){
      g.previewEvent=e.clientX===g.clientX?null:stretchedEvent(g.original,Math.max(MIN_DURATION,g.original.duration+t-g.startTime));
    }
    g.error=null;queueEvents();
  }catch(err){g.error=err;g.previewEvent=null;status(err.message,true);queueEvents();}
}
svg.addEventListener('pointerdown',e=>{
  if(gesture||e.button!==0)return;
  const p=point(e);
  if(p.x<plot.left||p.x>plot.right||p.y>plot.bottom)return;
  e.preventDefault();svg.focus({preventScroll:true});
  if(p.y<plot.top){seek(timeAt(p.x));return;}
  stopPlayback();
  const t=timeAt(p.x),pitch=pitchAtY(p.y);
  if(tool==='select'){
    const resize=e.target.closest('[data-resize-id]')?.dataset.resizeId;
    const hit=resize??e.target.closest('[data-hit-id]')?.dataset.hitId;
    selected=hit??null;
    if(!hit){drawEvents();return;}
    const original=findEvent(project,hit);
    gesture={pointer:e.pointerId,tool:resize?'resize':'move',id:hit,original,startTime:t,startPitch:pitch,clientY:e.clientY,clientX:e.clientX};
    if(!resize)beginAudition(gesture,original.pitchCurve[0].pitch);
  }else{
    selected=null;
    const drawn=reference.snapEnabled?snapPitch(pitch,reference):pitch;
    if(drawn===null){status('No audible pitch guide is available.',true);drawEvents();return;}
    gesture={pointer:e.pointerId,tool,id:freshId(),startTime:t,lastTime:t,startPitch:drawn,
      points:[{offsetSeconds:0,pitch:drawn}]};
    gesture.draft=createDraft(gesture);
    beginAudition(gesture,drawn);
  }
  svg.setPointerCapture(e.pointerId);drawEvents();
});
svg.addEventListener('pointermove',updateGesture);
svg.addEventListener('pointerup',e=>{
  if(!gesture||gesture.pointer!==e.pointerId)return;
  updateGesture(e);
  const g=gesture;gesture=null;g.voice?.release();
  try{
    if(g.error)throw g.error;
    if(g.draft){assignProject(addEvent(project,g.draft),'Draw event');selected=g.id;status('Event added.');}
    else if(g.previewEvent){assignProject(replaceEvent(project,g.id,g.previewEvent),g.tool);status(g.tool==='move'?'Event moved.':'Event resized.');}
  }catch(err){status(err.message,true);}
  if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
  render();
});
svg.addEventListener('pointercancel',e=>{if(gesture?.pointer===e.pointerId)abortGesture();});
svg.addEventListener('lostpointercapture',e=>{if(gesture?.pointer===e.pointerId)abortGesture();});
function setTool(next){
  abortGesture();tool=next;svg.classList.toggle('select',tool==='select');
  for(const button of document.querySelectorAll('[data-tool]'))button.setAttribute('aria-pressed',String(button.dataset.tool===tool));
  $('hint').textContent=tool==='note'?'Drag a horizontal note at any pitch.':
    tool==='curve'?'Draw from left to right; pitch can move freely up and down.':
    'Drag a line to move it; drag its right-end grip to stretch or compress it.';
  drawEvents();
}
function deleteSelected(){
  if(!selected)return;
  abortGesture();stopPlayback();
  assignProject(removeEvent(project,selected),'Delete event');selected=null;status('Event deleted.');render();
}
for(const b of document.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>setTool(b.dataset.tool));
$('delete').addEventListener('click',deleteSelected);
$('undo').addEventListener('click',()=>changeHistory('undo'));
$('redo').addEventListener('click',()=>changeHistory('redo'));
$('play').addEventListener('click',()=>{abortGesture();void play();});
$('stop').addEventListener('click',()=>{abortGesture();stopPlayback(true);audio.stopAll();status('Stopped.');});
$('seek').addEventListener('input',()=>seek(Number($('seek').value)));
$('audition').addEventListener('change',()=>{if(!$('audition').checked){gesture?.voice?.release();if(gesture)gesture.voice=null;audio.cancelGroup('draw');}});
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,textarea,select,[contenteditable=true]'))return;
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();changeHistory(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo');return;
  }
  if(e.target.matches('button'))return;
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();deleteSelected();}
  if(e.key==='Escape'){abortGesture();selected=null;drawEvents();}
});
function setView(next){
  abortGesture();
  const maxSpan=Math.max(120,Math.min(Number.MAX_VALUE,durationCache*1.1),view.span);
  const span=clamp(next.span,.25,maxSpan);
  const range=clamp(next.range,120,maxPitch-minPitch);
  view={start:Math.max(0,next.start),span,low:clamp(next.low,minPitch,maxPitch-range),range};
  render();
}
function timePan(f){setView({...view,start:view.start+view.span*f});}
function pitchPan(f){setView({...view,low:view.low+view.range*f});}
function timeZoom(f){const span=clamp(view.span*f,.25,Math.max(120,durationCache*1.1));setView({...view,span,start:view.start+(view.span-span)/2});}
function pitchZoom(f){const range=clamp(view.range*f,120,maxPitch-minPitch);setView({...view,range,low:view.low+(view.range-range)/2});}
for(const [id,fn] of Object.entries({'time-left':()=>timePan(-.4),'time-right':()=>timePan(.4),'time-in':()=>timeZoom(.65),'time-out':()=>timeZoom(1/.65),'pitch-down':()=>pitchPan(-.35),'pitch-up':()=>pitchPan(.35),'pitch-in':()=>pitchZoom(.65),'pitch-out':()=>pitchZoom(1/.65)}))$(id).addEventListener('click',fn);
svg.addEventListener('wheel',e=>{
  e.preventDefault();
  if(e.ctrlKey||e.metaKey)timeZoom(e.deltaY>0?1.12:1/1.12);
  else if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))timePan((e.deltaX||e.deltaY)>0?.15:-.15);
  else pitchPan(e.deltaY>0?-.12:.12);
},{passive:false});
function fitView(){
  let low=hzToPitch(110),high=hzToPitch(880);
  if(project.events.length){
    low=Infinity;high=-Infinity;
    for(const e of project.events)for(const p of e.pitchCurve){low=Math.min(low,p.pitch);high=Math.max(high,p.pitch);}
    low=Math.max(minPitch,low-300);high=Math.min(maxPitch,high+300);
  }
  setView({start:0,span:Math.max(8,durationCache*1.1),low,range:Math.max(600,high-low)});
}
$('fit').addEventListener('click',fitView);
$('reference-form').addEventListener('submit',e=>{
  e.preventDefault();
  try{
    const rootHz=Number($('root-hz').value),periodCents=parsePeriod($('period-value').value,$('period-unit').value);
    changeReference({...reference,rootHz,periodCents});
  }catch(err){status('Reference: '+err.message,true);}
});
let previousUnit=$('period-unit').value;
$('period-unit').addEventListener('change',()=>{
  const nextUnit=$('period-unit').value;
  try{
    const cents=parsePeriod($('period-value').value,previousUnit);
    $('period-value').value=displayPeriod(cents,nextUnit);
    previousUnit=nextUnit;
  }catch(err){$('period-unit').value=previousUnit;status('Period: '+err.message,true);}
});
$('show-guides').addEventListener('change',()=>changeReference({...reference,showGuides:$('show-guides').checked},false));
$('pitch-lock').addEventListener('change',()=>changeReference({...reference,snapEnabled:$('pitch-lock').checked},false));
$('retune').addEventListener('click',()=>{
  if(!selected)return;
  abortGesture();stopPlayback();
  try{assignProject(retuneEvent(project,selected,reference),'Retune event');render();status('Selected event retuned to period guides.');}
  catch(err){status('Retune: '+err.message,true);}
});
$('save').addEventListener('click',()=>{
  abortGesture();
  const blob=new Blob([serializeWorkstation(project,reference)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='xen-workstation.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  history.markExported();updateDocumentUI();const h=history.snapshot();recovery?.queue(h.value,h.dirty);recovery?.flush();
  status('Project export requested.');
});
$('load').addEventListener('click',()=>{$('file').click();});
$('file').addEventListener('change',async()=>{
  const file=$('file').files?.[0];$('file').value='';
  if(!file)return;
  const request=++loadingRevision;
  try{
    if(file.size>MAX_FILE_BYTES)throw new RangeError('Project file exceeds 32 MiB.');
    const next=decodeWorkingCopy(await file.text());
    if(request!==loadingRevision)return;
    if(!allowReplacement()){status('Load cancelled; current project unchanged.');return;}
    replaceWorkingCopy(next);recovery?.flush();status('Project loaded.');
  }catch(e){if(request===loadingRevision)status('Load: '+e.message,true);}
});
window.addEventListener('blur',abortGesture);
window.addEventListener('pagehide',e=>{
  recovery?.flush();abortGesture();stopPlayback();audio.stopAll();
  if(!e.persisted){transport.dispose();void audio.dispose().catch(()=>{});}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    recovery?.flush();
    const active=['playing','starting'].includes(transport.snapshot().state);
    abortGesture();if(active)stopPlayback();audio.stopAll();
    if(active)status('Playback paused while hidden.');
  }
});
new ResizeObserver(()=>{drawGrid();drawEvents();}).observe(svg);
syncReference();render();updateDocumentUI();
let storage;
try{storage=window.localStorage;}catch{}
recovery=createRecovery({storage,encode:doc=>serializeWorkstation(doc.music,doc.reference),
  decode:decodeWorkingCopy,onStatus:info=>{
    $('recovery-status').textContent=info.message;$('recovery-status').dataset.state=info.state;
  }});
function recoveryControls(){
  $('restore-recovery').hidden=$('discard-recovery').hidden=!recovery.hasPending();
}
recoveryControls();
$('restore-recovery').addEventListener('click',()=>{
  try{
    const saved=recovery.read();if(!saved||!allowReplacement())return;
    if(!recovery.resolve())return;
    loadingRevision++;replaceWorkingCopy(saved.value,{dirty:saved.dirty});
    recoveryControls();recovery.flush();status('Working copy restored.');
  }catch(err){status('Recovery: '+err.message,true);}
});
$('discard-recovery').addEventListener('click',()=>{
  try{
    if(!window.confirm('Discard the previous local recovery copy?'))return;
    if(recovery.discard()){
      recoveryControls();const h=history.snapshot();recovery.queue(h.value,h.dirty);recovery.flush();
    }
  }catch(err){status('Recovery: '+err.message,true);}
});
window.addEventListener('storage',e=>{if(e.key===RECOVERY_KEY||e.key===null)recovery.externalChange();});

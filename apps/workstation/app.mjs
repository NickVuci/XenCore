import {hzToPitch,pitchToHz} from '../../packages/xen-math/index.mjs';
import {createXenAudioEngine,MIN_FREQUENCY,MAX_FREQUENCY} from '../../packages/xen-audio/index.mjs';
import {createXenTransport,MAX_STANDALONE_METRONOME_SECONDS} from '../../packages/xen-transport/index.mjs';
import {createProject,createNote,createEvent,stretchedEvent,
  findEvent,projectDuration,toAudioEvents,MAX_POINTS} from '../../packages/xen-music/index.mjs';

import {DEFAULT_REFERENCE,validateReference,parsePeriod,displayPeriod,snapPitch,visibleGuides}
  from './reference.mjs';
import {createConstantTempoMap,createReferenceGrid,equalReferenceLevel,subdivideReferenceLevel,projectRhythmicGuides,snapRhythmicTime,projectCollectionGuides,snapCollectionTime,withReferenceCollectionGrid,removeReferenceCollectionGrid,createGroupedReferenceGrid,appendReferenceSubdivision,subdivideDuration} from '../../packages/xen-rhythm/index.mjs';
import {createPitchContourProject,isPitchAnchoredContour} from '../../packages/xen-music/index.mjs';
import {isReferenceCollection,asReferenceCollection} from './rhythm-document.mjs';
import {formatTempoEditor,parseTempoEditor} from './tempo-editor.mjs';
import {createPitchDocument,decodePitchDocument} from './pitch-document.mjs';
import {createPitchWorkstationSession} from './pitch-workstation-session.mjs';
import {nativeEventId} from './native-canvas-edit.mjs';
import {createTonalEditor} from './tonal-editor.mjs';
import {createTransformEditor} from './transform-editor.mjs';
import {createEventIdentityEditor} from './event-identity-editor.mjs';
import {findNative,drawCommand,moveCommand,resizeCommand,inspectorCommand,legacyHostTarget} from './canvas-host.mjs';
import {RECOVERY_KEY} from './recovery.mjs';
import {openRecoveryDatabase,createIndexedRecoveryStore} from './indexed-recovery-store.mjs';
import {createTransactionalRecovery,decodeLegacyRecovery} from './transactional-recovery.mjs';
import {queuePitchRecovery} from './pitch-recovery-session.mjs';
import {resizeFromLeft,anchoredView,segmentDistance} from './precision.mjs';
import {selectionRect,marqueeIds,groupBounds} from './selection.mjs';
import {viewportFromRanges,viewportRanges,fitEvents} from './viewport.mjs';
import {navigatorDomain,navigatorInterval,dragInterval,intervalView,intervalFractions} from './navigator.mjs';
import {tooltipPosition,installControlHelp} from './tooltips.mjs';

const $=id=>document.getElementById(id);
const svg=$('canvas'),grid=$('grid'),events=$('events'),cursor=$('cursor');
const plot={left:82,top:28,right:984,bottom:418,width:902,height:390};
const minPitch=hzToPitch(MIN_FREQUENCY),maxPitch=hzToPitch(MAX_FREQUENCY);
const MIN_DURATION=.025;
let project=createProject(), selected=null, tool='note', gesture=null;
let selectedIds=new Set();
// selected is the sole selected ID, never a hidden primary of a multi-selection.
function setSelection(ids){selectedIds=new Set(ids);selected=selectedIds.size===1?selectedIds.values().next().value:null;}
function eventCount(n){return n===1?'event':n+' events';}
let reference={...DEFAULT_REFERENCE};
let view={start:0,span:8,low:hzToPitch(110),range:3600};
let position=0,frame=0;
const viewportDirty=new Set();let viewportKey='',navGesture=null,seekDraft=false;
let timeExtent=8;const touchSelection=window.matchMedia('(pointer: coarse)');
const rendered=new Map(), pitchBounds=new WeakMap(), panPointers=new Map();
let panBase=null, overlapIds=[], inspectorEvent=null, inspectorReference=null, inspectorFields=null;
let handles,draftLayer;
let loadingRevision=0, durationCache=0, pendingPaint=0;
const MAX_FILE_BYTES=32*1024*1024;
const host=createPitchWorkstationSession(createPitchDocument({project:createPitchContourProject(),reference,preferredFormat:'xen-workstation-v5'}));
// All snapshots below are immutable derived views; no independent history.
const history=Object.freeze({snapshot(){const h=host.snapshot();return {...h,version:h.revision,value:Object.freeze({music:h.realized,anchored:h.value.project,reference:h.value.reference,rhythm:h.value.rhythm})};},
 undo:host.undo,redo:host.redo});
const canonical=()=>host.snapshot().value;
let transformEditor=null,transformGhosts=null,tonalEditor=null,identityEditor=null,identityGhosts=null,identityKinds=new Map(),identityKindsProject=null,tonalGhosts=null,tonalProjection=null,tonalSnapCache=null,visibleTonalGuides=[];
let recovery=null,recoveryStore=null,recoveryTimer=null,recoveryQueued=false,recoveryBusy=false,recoveryInit=0,recoveryFallback=null;
let recoveryChannel=null;
function cancelRecoveryTimer(){if(recoveryTimer!==null){clearTimeout(recoveryTimer);recoveryTimer=null;}}
function queueRecovery(){
 recoveryQueued=true;
 if(!recovery||recoveryBusy)return;
 try{queuePitchRecovery(host,recovery);recoveryQueued=false;cancelRecoveryTimer();const state=recovery.snapshot();
  if(state.available&&!state.pending&&!state.conflict)recoveryTimer=setTimeout(()=>void flushRecovery(),400);
 }catch(e){recoveryStatus({state:'error',message:'Recovery queue failed. Save a file manually.'});}
}
async function flushRecovery(){
 cancelRecoveryTimer();
 if(!recovery||recoveryBusy)return false;
 const active=recovery;
 try{const done=await active.flush();if(active===recovery){if(done)recoveryChannel?.postMessage('changed');recoveryControls();}return done;}
 catch{return false;}
}
const rhythmKey=x=>x.gridId+':'+x.levelId;
const targetField={show:'rhythmVisible',snap:'rhythmTargets',click:'rhythmClick'};
function availableRhythmPairs(doc){return asReferenceCollection(doc.rhythm).grids.flatMap(e=>[{id:'cycle',role:'cycle'},...e.grid.levels].map(l=>({gridId:e.id,levelId:l.id,role:l.role})));}
function initializeRhythmTargets(previous,{reset=false}={}){
 const h=host.snapshot(),all=availableRhythmPairs(h.value),old=new Set(reset?[]:availableRhythmPairs(previous).map(rhythmKey)),patch={};
 for(const kind of ['show','snap','click']){
  const field=targetField[kind],keep=reset?[]:h.settings[field],keys=new Set(keep.map(rhythmKey));
  patch[field]=[...keep,...all.filter(p=>!old.has(rhythmKey(p))&&!keys.has(rhythmKey(p))&&(kind!=='click'||['cycle','pulse'].includes(p.role))).map(({gridId,levelId})=>({gridId,levelId}))];
 }
 host.configure(patch);
}
let rhythmTargetKey=null,rhythmSettingsRevision=-1,tempoEditorKey=null;
function protectUnload(e){e.preventDefault();e.returnValue='';}
function updateDocumentUI(){
  const h=history.snapshot();
  $('undo').disabled=!h.canUndo;$('redo').disabled=!h.canRedo;
  for(const [id,label] of [['undo',h.undoLabel],['redo',h.redoLabel]]){
    const verb=id==='undo'?'Undo':'Redo';
    const name=label?verb+': '+label:verb;
    $(id).dataset.help=name+' · '+(id==='undo'?'Ctrl/Cmd+Z':'Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y');$(id).setAttribute('aria-label',name);
  }
  $('edit-action').textContent=h.lastAction??'No editing actions';$('action-status').textContent=$('edit-action').textContent;
  $('document-state').textContent=h.dirty?'Unsaved changes':'No changes since export/load';
  $('save-format').textContent='Working format: '+h.saveFormat;updateCopyReport();
  window.removeEventListener('beforeunload',protectUnload);
  if(h.dirty)window.addEventListener('beforeunload',protectUnload);
}
function applyHistory({sync=true,queue=true}={}){
  const h=history.snapshot();
  project=h.value.music;reference=h.value.reference;durationCache=projectDuration(project);
  const existing=new Set(project.events.map(e=>e.id));
  setSelection([...selectedIds].filter(id=>existing.has(id)));
  if(sync)syncReference();
  syncRhythm();tonalEditor?.sync();identityEditor?.sync(selectedIds);transformEditor?.sync(selectedIds);
  updateDocumentUI();
  if(queue)queueRecovery();
}
function assignPrepared(plan,label){
 const previous=canonical();if(!host.commit(plan,label))return false;
 if(plan.kind==='rhythm')initializeRhythmTargets(previous);
 applyHistory({sync:false});return true;
}
function applyCommand(command,label){return assignPrepared(host.prepare(command),label);}
function changeHistory(direction){
  abortGesture();stopPlayback();
  if(history[direction]()){applyHistory();render();editNotice(history.snapshot().lastAction+'.');}
}
function afterReplacement({queue=true}={}){
 tonalEditor?.cancel();identityEditor?.cancel();transformEditor?.cancel();const next=canonical();
 abortGesture();stopPlayback(true);audio.stopAll();setSelection([]);overlapIds=[];
 rhythmTargetKey=null;tempoEditorKey=null;$('rhythm-click-only').checked=false;
 if(host.snapshot().saveFormat!=='xen-workstation-v5')initializeRhythmTargets(next,{reset:true});
 applyHistory({queue});viewportDirty.clear();fitView();syncViewportFields(true);
}
function replaceWorkingCopy(next,{dirty=false,token=host.beginLoad()}={}){
 const candidate=host.prepareValidatedLoad(token,next,{dirty});
 try{host.commitLoad(candidate,{discardDirty:true});}catch(e){host.cancelLoad(candidate);throw e;}
 afterReplacement();
}
function allowReplacement(){
  return !history.snapshot().dirty||window.confirm('Replace the current unsaved project? Export it first if you want to keep it.');
}
const audio=createXenAudioEngine({onError:e=>status('Audio: '+e.message,true)});
function clickOnlyEnabled(){return $('rhythm-click').checked&&$('rhythm-click-only').checked&&!$('rhythm-click-only').disabled;}
function clickEnd(){
 const end=$('rhythm-click-end').valueAsNumber;
 if(!Number.isFinite(end)||end<=0||end>MAX_STANDALONE_METRONOME_SECONDS)throw new RangeError('Click-only end time must be greater than zero and at most 3600 seconds.');
 return end;
}
function playbackEnd(){return clickOnlyEnabled()?clickEnd():durationCache;}
function metronomeConfig(){
 const d=history.snapshot().value;
 if(!$('rhythm-click').checked||!d.rhythm)return null;
 const standalone=clickOnlyEnabled()?{standaloneEndSeconds:clickEnd()}:{};
 if(!isReferenceCollection(d.rhythm))return {grid:d.rhythm,tempoMap:d.anchored.tempoMap,...standalone};
 const selection=rhythmSelection('click');
 return {collection:d.rhythm,tempoMap:d.anchored.tempoMap,...standalone,options:{coincidence:$('rhythm-coincidence').value,streams:d.rhythm.grids.map((e,i)=>({id:e.id,selection:selection.filter(s=>s.gridId===e.id),frequencyHz:Math.min(3000,660+i*110),accentHz:Math.min(4500,990+i*165)}))}};
}
const transport=createXenTransport({audio,groupId:'transport',getMetronome:metronomeConfig,onChange:transportChanged,
  onNotice:()=>status('Playback timing warning: late note resumed at its current pitch.',true)});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ns='http://www.w3.org/2000/svg';
handles=node('g');draftLayer=node('g');events.append(handles,draftLayer);
function node(tag,attrs={},text){
  const n=document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  if(text!==undefined)n.textContent=text;
  return n;
}
function status(message,error=false,{edit=false}={}){const el=$('status');el.textContent=message;el.dataset.error=String(error);el.classList.toggle('edit-notice',edit&&!error);}
function editNotice(message){status(message,false,{edit:true});}
function playbackStatus(message,error=false){$('playback-status').textContent=message;$('playback-status').dataset.error=String(error);if(error)status(message,true);}
function x(t){return plot.left+(t-view.start)/view.span*plot.width;}
function y(p){return plot.bottom-(p-view.low)/view.range*plot.height;}
function timeAt(px){return view.start+(clamp(px,plot.left,plot.right)-plot.left)/plot.width*view.span;}
function pitchAtY(py){return clamp(view.low+(plot.bottom-clamp(py,plot.top,plot.bottom))/plot.height*view.range,minPitch,maxPitch);}
function hz(p){return p===minPitch?MIN_FREQUENCY:p===maxPitch?MAX_FREQUENCY:pitchToHz(p);}
function fmt(n){return Number(n.toPrecision(5)).toString();}
function point(e){
  const r=svg.getBoundingClientRect();
  return {x:(e.clientX-r.left)*1000/r.width,y:(e.clientY-r.top)*440/r.height};
}
function timeStep(span){
  const count=Math.max(2,Math.min(16,Math.floor(svg.getBoundingClientRect().width/95)));
  const raw=span/count,b=10**Math.floor(Math.log10(raw)),n=raw/b;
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
  const source=host.snapshot().settings.snapSource;
  $('pitch-lock').checked=source!=='off';$('pitch-lock').dataset.help=source==='tonal'?'Tonal lock active; uncheck to turn snapping off. Choose the source in Tonal references.':'Legacy lock; use Tonal references to choose another snap source.';
}
function changeReference(next,includeDraft=true){
  const validated=validateReference(next);
  abortGesture();
  applyCommand({kind:'legacy-reference',reference:validated},'Pitch reference');
  syncReference(includeDraft);drawGrid();drawEvents();refreshGridTooltip();
  editNotice('Reference updated; existing pitches unchanged.');
}
function updatePlot(){
  const rect=svg.getBoundingClientRect();if(!rect.width||!rect.height)return;
  plot.left=Math.min(380,56*1000/rect.width);plot.right=Math.max(plot.left+1,1000-10*1000/rect.width);plot.width=plot.right-plot.left;
  const clip=svg.querySelector('#plot-clip rect');clip.setAttribute('x',plot.left);clip.setAttribute('width',plot.width);
  svg.style.setProperty('--label-scale-x',String(1000/rect.width));
  svg.style.setProperty('--label-scale-y',String(440/rect.height));
  const shell=$('plot-shell');shell.style.setProperty('--plot-top',plot.top/440*rect.height+'px');shell.style.setProperty('--plot-bottom',(440-plot.bottom)/440*rect.height+'px');
  shell.style.setProperty('--gutter',plot.left/1000*rect.width+'px');
  shell.parentElement.style.setProperty('--plot-top',plot.top/440*rect.height+'px');shell.parentElement.style.setProperty('--plot-bottom',(440-plot.bottom)/440*rect.height+'px');
}
function rhythmSelection(kind){
 const d=canonical();
 if(!isReferenceCollection(d.rhythm))return 'all';
 return host.snapshot().settings[targetField[kind]];
}
function timeSnapEnabled(){
 const d=history.snapshot().value;return $('rhythm-snap').checked&&!!d.rhythm&&(!isReferenceCollection(d.rhythm)||rhythmSelection('snap').length>0);
}
function snapTime(t,options={}){
 const d=history.snapshot().value;if(!timeSnapEnabled())return t;
 const g=isReferenceCollection(d.rhythm)?snapCollectionTime(d.rhythm,d.anchored.tempoMap,t,{selection:rhythmSelection('snap'),minSeconds:0,...options}):snapRhythmicTime(d.rhythm,d.anchored.tempoMap,t,{minSeconds:0,...options});
 if(!g)throw new RangeError('No eligible snap guide.');
 if(gesture?.guideBeats)gesture.guideBeats.set(g.seconds,g.beat);
 return g.seconds;
}
function syncRhythmTargets(d){
 const c=isReferenceCollection(d.rhythm)?d.rhythm:null;
 const revision=host.snapshot().settingsRevision;
 if(rhythmTargetKey===c&&rhythmSettingsRevision===revision)return;
 rhythmTargetKey=c;rhythmSettingsRevision=revision;
 const root=$('rhythm-targets');root.replaceChildren();
 if(!c)return;
 for(const e of c.grids){
  const heading=document.createElement('div');heading.className='rhythm-target-heading';heading.textContent=e.id+' · '+e.grid.period+' beats · origin '+e.grid.origin;root.append(heading);
  for(const l of [{id:'cycle',role:'cycle'},...e.grid.levels]){
   const key=e.id+':'+l.id;
   const settings=Object.fromEntries(Object.entries(targetField).map(([kind,field])=>[kind,host.snapshot().settings[field].some(p=>rhythmKey(p)===key)])),row=document.createElement('div'),name=document.createElement('span');row.className='rhythm-target-row';name.textContent=l.id;row.append(name);
   for(const [kind,label] of [['show','View'],['snap','Snap'],['click','Click']]){
    const wrap=document.createElement('label'),box=document.createElement('input');box.type='checkbox';box.checked=settings[kind];box.dataset.gridId=e.id;box.dataset.levelId=l.id;box.dataset.rhythmTarget=kind;box.setAttribute('aria-label',e.id+' '+l.id+' '+label);wrap.append(box,document.createTextNode(label));row.append(wrap);
    box.addEventListener('change',()=>{abortGesture();const field=targetField[kind],old=host.snapshot().settings[field],next=old.filter(p=>rhythmKey(p)!==key);if(box.checked)next.push({gridId:e.id,levelId:l.id});host.configure({[field]:next});if(kind==='click')stopPlayback();drawGrid();drawEvents();});
   }
   root.append(row);
  }
 }
}
function syncTempoEditor(map,force=false){
 if(!force&&map===tempoEditorKey)return;
 tempoEditorKey=map;
 const fields=map?formatTempoEditor(map):{startSeconds:'0',points:'0 120 step'};
 $('rhythm-tempo-origin').value=fields.startSeconds;$('rhythm-tempo-points').value=fields.points;
}
function syncClickOnly(){
 const enabled=$('rhythm-click').checked&&!$('rhythm-click').disabled;
 $('rhythm-click-only').disabled=!enabled;
 if(!enabled)$('rhythm-click-only').checked=false;
 $('rhythm-click-end').disabled=!clickOnlyEnabled();
}
function syncRhythm(){
 const d=history.snapshot().value,m=d.anchored?.tempoMap,c=isReferenceCollection(d.rhythm),available=c?d.rhythm.grids.length>0:!!d.rhythm;
 $('rhythm-state').textContent=m?(m.points.length===1?'Tempo: '+m.points[0].bpm+' BPM':'Variable tempo map · '+m.points.length+' points')+(c?' · '+d.rhythm.grids.length+' independent grids':d.rhythm?' · cycle '+d.rhythm.period+' beats':' · no guide grid'):'Free time · no tempo map';
 for(const id of ['rhythm-show','rhythm-snap','rhythm-click']){const el=$(id);el.disabled=!available;if(!available)el.checked=false;}
 $('rhythm-grid-apply').disabled=!m||c;
 for(const id of ['rhythm-grid-upsert','rhythm-grid-remove','rhythm-level-add'])$(id).disabled=!m;
 $('rhythm-coincidence').disabled=!c;
 $('rhythm-new-anchor').disabled=!m;if(!m)$('rhythm-new-anchor').value='seconds';
 // A legacy single grid has no per-level selector; its explicit global
 // snap/view controls retain the existing all-level semantics.
 if(d.rhythm&&!c)host.configure({rhythmTargets:'all',rhythmVisible:'all'});
 syncRhythmTargets(d);syncTempoEditor(m??null);syncClickOnly();
}
function syncRhythmSelection(){
 const d=history.snapshot().value,chosen=d.anchored?.events.filter(e=>selectedIds.has(nativeEventId(e)))??[];
 const anchors=new Set(chosen.map(e=>e.anchor));
 $('rhythm-anchor-state').textContent=selectedIds.size?(anchors.size>1?'Mixed anchors':anchors.has('beats')?'Beat anchored':'Seconds anchored'):'No selection';
 $('rhythm-beats').disabled=!selectedIds.size||!d.anchored?.tempoMap||anchors.size===1&&anchors.has('beats')||chosen.some(e=>isPitchAnchoredContour(e)&&e.anchor!=='beats');
 $('rhythm-seconds').disabled=!selectedIds.size||!anchors.has('beats')||chosen.some(e=>isPitchAnchoredContour(e)&&e.anchor!=='seconds');
 $('rhythm-quantize').disabled=!selectedIds.size||!d.rhythm||anchors.size>1||isReferenceCollection(d.rhythm)&&!rhythmSelection('snap').length;
}
function rhythmicEdit(label,fn){
 try{abortGesture();const plan=host.prepare(fn(history.snapshot().value));stopPlayback();if(assignPrepared(plan,label)){render();editNotice(label+'.');}}
 catch(err){status(label+': '+err.message,true);}
}
$('rhythm-tempo-apply').addEventListener('click',()=>rhythmicEdit('Set constant tempo',d=>({kind:'tempo',tempoMap:createConstantTempoMap($('rhythm-bpm').value.trim())})));
$('rhythm-map-apply').addEventListener('click',()=>rhythmicEdit('Set tempo map',d=>({kind:'tempo',tempoMap:parseTempoEditor($('rhythm-tempo-origin').value,$('rhythm-tempo-points').value)})));
$('rhythm-map-reset').addEventListener('click',()=>syncTempoEditor(history.snapshot().value.anchored?.tempoMap??null,true));
$('rhythm-grid-apply').addEventListener('click',()=>rhythmicEdit('Set reference grid',d=>{
 const count=$('rhythm-pulses').valueAsNumber,div=$('rhythm-divisions').valueAsNumber;
 if(!Number.isInteger(count)||count<1||count>16||!Number.isInteger(div)||div<1||div>16)throw new RangeError('Use 1–16 pulses and divisions.');
 const pulse=equalReferenceLevel(count,count,{id:'pulse',parentId:'cycle'}),g=createReferenceGrid({period:count,levels:[pulse]});
 const grid=div===1?g:createReferenceGrid({period:count,levels:[pulse,subdivideReferenceLevel(g,'pulse',{id:'subdivision',weights:Array(div).fill(1)})]});
 return {kind:'rhythm',rhythm:grid};
}));
const weights=id=>$(id).value.trim().split(/[\s,]+/).filter(Boolean);
$('rhythm-grid-upsert').addEventListener('click',()=>rhythmicEdit('Add / replace rhythmic grid',d=>{
 const id=$('rhythm-grid-id').value.trim(),period=$('rhythm-period').value.trim(),origin=$('rhythm-origin').value.trim();
 const pulses=subdivideDuration(period,weights('rhythm-weights')),groups=weights('rhythm-groups');
 let g=groups.length?createGroupedReferenceGrid({pulses,groups:groups.map(Number),origin}):createReferenceGrid({period,origin,levels:[{id:'pulse',role:'pulse',parentId:'cycle',steps:pulses}]});
 const sub=weights('rhythm-subweights');
 if(sub.length)g=appendReferenceSubdivision(g,'pulse',{id:'subdivision',weights:sub});
 return {kind:'rhythm',rhythm:withReferenceCollectionGrid(asReferenceCollection(d.rhythm),id,g)};
}));
$('rhythm-grid-remove').addEventListener('click',()=>rhythmicEdit('Remove rhythmic grid',d=>({kind:'rhythm',rhythm:removeReferenceCollectionGrid(asReferenceCollection(d.rhythm),$('rhythm-grid-id').value.trim())})));
$('rhythm-level-add').addEventListener('click',()=>rhythmicEdit('Append rhythmic subdivision',d=>{
 const c=asReferenceCollection(d.rhythm),id=$('rhythm-grid-id').value.trim(),entry=c.grids.find(e=>e.id===id);
 if(!entry)throw new RangeError('Unknown grid ID.');
 const next=appendReferenceSubdivision(entry.grid,$('rhythm-parent').value.trim(),{id:$('rhythm-level-id').value.trim(),weights:weights('rhythm-refinement')});
 return {kind:'rhythm',rhythm:withReferenceCollectionGrid(c,id,next)};
}));
$('rhythm-coincidence').addEventListener('change',()=>{stopPlayback();playbackStatus('Metronome setting applied to next playback.');});
$('rhythm-show').addEventListener('change',drawGrid);
$('rhythm-snap').addEventListener('change',()=>{abortGesture();drawEvents();});
$('rhythm-new-anchor').addEventListener('change',()=>{abortGesture();drawEvents();});
$('rhythm-click').addEventListener('change',()=>{stopPlayback();syncClickOnly();playbackStatus('Metronome setting applied to next playback.');});
$('rhythm-click-only').addEventListener('change',()=>{abortGesture();stopPlayback(true);syncClickOnly();drawNavigators();});
$('rhythm-click-end').addEventListener('change',()=>{abortGesture();stopPlayback(true);try{clickEnd();drawNavigators();}catch(e){status(e.message,true);}});
for(const [id,anchor] of [['rhythm-beats','beats'],['rhythm-seconds','seconds']])$(id).addEventListener('click',()=>rhythmicEdit('Anchor to '+anchor,d=>({kind:'convert-time',ids:[...selectedIds],anchor,mode:'numerical'})));
$('rhythm-quantize').addEventListener('click',()=>rhythmicEdit('Quantize group onset',d=>({kind:'move-rhythm',ids:[...selectedIds],snap:true})));
function tonalGuides(){
 const s=host.snapshot(),c=s.value.project.context,min=view.low,max=min+view.range;
 if(tonalProjection?.context===c&&tonalProjection.settings===s.settingsRevision&&tonalProjection.min===min&&tonalProjection.max===max)return tonalProjection.result;
 let result;
 try{result=host.guides(min,max,128).tonal;}catch(e){result={guides:[],dense:false,error:e.message};}
 tonalProjection={context:c,settings:s.settingsRevision,min,max,result};return result;
}
function activeSnap(raw,min=minPitch,max=maxPitch){
 const s=host.snapshot(),source=s.settings.snapSource;
 if(source==='off')return {pitch:raw,source:'off'};
 if(source==='legacy'){
  const pitch=snapPitch(raw,reference,min,max);if(pitch===null)throw RangeError('No audible pitch guide is available.');
  return {pitch,source:'legacy'};
 }
 if(tonalSnapCache?.context===s.value.project.context&&tonalSnapCache.settings===s.settingsRevision&&tonalSnapCache.raw===raw&&tonalSnapCache.min===min&&tonalSnapCache.max===max)return tonalSnapCache.guide;
 const guide=host.snap(raw,min,max);
 if(!guide)throw RangeError('No eligible tonal target.');
 tonalSnapCache={context:s.value.project.context,settings:s.settingsRevision,raw,min,max,guide};return guide;
}
function describeGuide(g){
 if(!g?.members?.length)return '';
 const names=g.members.slice(0,6).map(m=>m.referenceId+'/'+m.memberId+' @ '+String(m.periodIndex));
 return names.join(', ')+(g.members.length>6?' + '+(g.members.length-6)+' more':'')+(g.members.length>1?(g.coincidence==='exact'?' · exact aliases':' · numerical coincidence (distinct roots)'):'');
}
function drawGrid(){
  updatePlot();grid.replaceChildren();
  const step=timeStep(view.span),first=Math.ceil(view.start/step);
  for(let i=0;i<24;i++){
    const t=(first+i)*step;if(t>view.start+view.span+1e-10)break;
    grid.append(node('line',{x1:x(t),x2:x(t),y1:plot.top,y2:plot.bottom,class:'grid-line'}));
    // The editable bounds already identify the two endpoints. Keep the ruler's interior ticks only.
    const edge=22*1000/Math.max(1,svg.getBoundingClientRect().width);
    if(x(t)>plot.left+edge&&x(t)<plot.right-edge)grid.append(node('text',{x:x(t),y:18,'text-anchor':'middle',class:'tick-label','data-axis-tick':'time'},fmt(t)+' s'));
  }
  const rd=history.snapshot().value;$('rhythm-density').textContent='';
  if(rd.rhythm&&$('rhythm-show').checked){
    try{const guides=isReferenceCollection(rd.rhythm)?projectCollectionGuides(rd.rhythm,rd.anchored.tempoMap,view.start,view.start+view.span,{maxGuides:512,selection:rhythmSelection('show')}):projectRhythmicGuides(rd.rhythm,rd.anchored.tempoMap,view.start,view.start+view.span,{maxGuides:512});for(const g of guides){
      grid.append(node('line',{x1:x(g.seconds),x2:x(g.seconds),y1:plot.top,y2:plot.bottom,class:'rhythm-guide'+(g.members.some(m=>m.role==='cycle')?' cycle-guide':''),'data-beat':g.beat,...(isReferenceCollection(rd.rhythm)?{'data-grid-ids':[...new Set(g.members.map(m=>m.gridId))].join(' ')}:{})}));
    }}catch(err){$('rhythm-density').textContent='Guides hidden: '+err.message;}
  }
  // Numeric Hz axis labels are independent of optional guides.
  const pitchTicks=Math.max(3,Math.min(12,Math.floor(svg.getBoundingClientRect().height/65)));
  for(let i=0;i<=pitchTicks;i++){
    const p=view.low+view.range*i/pitchTicks,py=y(p);
    grid.append(node('line',{x1:plot.left,x2:plot.right,y1:py,y2:py,class:'grid-line'}));
    if(i>0&&i<pitchTicks)grid.append(node('text',{x:plot.left-7*1000/svg.getBoundingClientRect().width,y:py+4,'text-anchor':'end',class:'tick-label','data-axis-tick':'pitch'},fmt(hz(p))));
  }
  const {guides,dense}=visibleGuides(reference,view.low,view.low+view.range);
  for(const g of guides){
    const py=y(g.pitch),isRoot=g.index===0;
    grid.append(node('line',{x1:plot.left,x2:plot.right,y1:py,y2:py,
      class:'period-guide'+(isRoot?' root-guide':''),'data-period-index':g.index,'data-pitch':g.pitch}));
    // Label only when spacing permits. All guides remain present for hit-free reference.
    if(isRoot||reference.periodCents/view.range*svg.getBoundingClientRect().height*390/440>=18)
      grid.append(node('text',{x:plot.right-5,y:clamp(py-4,plot.top+12,plot.bottom-4),
        'text-anchor':'end',class:'guide-label'},(isRoot?'Root':'P '+g.index)+(Math.abs(g.pitch-view.low)<1e-7||Math.abs(g.pitch-view.low-view.range)<1e-7?'':' · '+fmt(hz(g.pitch))+' Hz')));
  }
  const tonal=tonalGuides();visibleTonalGuides=tonal.guides;tonalEditor?.setGuides(tonal);
  for(const g of tonal.guides){
    const py=y(g.pitch),line=node('line',{x1:plot.left,x2:plot.right,y1:py,y2:py,
      class:'tonal-guide'+(g.members.length>1?' coincident':''),'data-tonal-pitch':g.pitch,'data-tonal-count':g.members.length,'data-tonal-coincidence':g.coincidence});
    line.append(node('title',{},describeGuide(g)));grid.append(line);
    if(g.members.length>1)grid.append(node('text',{x:plot.left+4,y:clamp(py-3,plot.top+10,plot.bottom-3),class:'guide-label','data-tonal-alias-count':g.members.length},'×'+g.members.length));
  }
  const settings=host.snapshot().settings,info=[];
  if(dense)info.push('Dense period guides hidden; locking still uses all repetitions.');
  if(tonal.dense)info.push('Dense tonal guides hidden (128-line limit); zoom or hide members. Snap targets unchanged.');
  if(tonal.error)info.push('Tonal guides hidden: '+tonal.error);
  if(settings.snapSource==='tonal')info.push(settings.pitchTargets.length?'Tonal lock · '+settings.pitchTargets.length+' nominal targets.':'Tonal lock · no target selected; drawing cannot snap.');
  else if(settings.snapSource==='legacy')info.push('Pitch lock on · curve points snap; interpolation remains continuous.');
  $('guide-info').textContent=info.join(' ');
  grid.append(node('path',{d:'M'+plot.left+' '+plot.top+'V'+plot.bottom+'H'+plot.right,fill:'none',class:'axis'}),
    node('text',{x:8,y:18,class:'tick-label'},'Hz'));
  grid.append(node('rect',{x:plot.left,y:0,width:plot.width,height:plot.top,class:'ruler-surface','aria-hidden':'true'}),node('rect',{x:0,y:plot.top,width:plot.left,height:plot.height,class:'pitch-surface','aria-hidden':'true'}));
  $('view').textContent=fmt(view.start)+'–'+fmt(view.start+view.span)+' s · '+fmt(hz(view.low))+'–'+fmt(hz(view.low+view.range))+' Hz';
  $('time-range').textContent=fmt(view.start)+'–'+fmt(view.start+view.span)+' s';
  for(const label of grid.querySelectorAll('text')){
    const sx=Math.max(1,svg.getBoundingClientRect().width)/1000,sy=Math.max(1,svg.getBoundingClientRect().height)/440;
    const a=Number(label.getAttribute('x')),b=Number(label.getAttribute('y'));
    label.style.fontSize='12px';label.setAttribute('transform','translate('+a+' '+b+') scale('+1/sx+' '+1/sy+') translate('+(-a)+' '+(-b)+')');
  }
  syncViewportFields();drawNavigators();
}
function eventPath(e){
  const points=e.pitchCurve;
  const coords=points.map(p=>[x(e.start+p.offsetSeconds),y(p.pitch)]);
  const last=points.at(-1);
  if(last.offsetSeconds<e.duration)coords.push([x(e.start+e.duration),y(last.pitch)]);
  return coords.map(([a,b],i)=>(i?'L':'M')+a+' '+b).join(' ');
}
function bounds(e){
  let b=pitchBounds.get(e);
  if(!b){let low=Infinity,high=-Infinity;for(const p of e.pitchCurve){low=Math.min(low,p.pitch);high=Math.max(high,p.pitch);}b={low,high};pitchBounds.set(e,b);}
  return b;
}
function isVisible(e){
  if(e.start+e.duration<view.start||e.start>view.start+view.span)return false;
  const b=bounds(e),margin=view.range*.04;
  return b.high>=view.low-margin&&b.low<=view.low+view.range+margin;
}
function syncInspector(force=false){
  syncRhythmSelection();identityEditor?.sync(selectedIds);transformEditor?.sync(selectedIds);
  const e=selected?findEvent(project,selected):null;
  $('inspector').hidden=!e;
  if(!e){inspectorEvent=null;inspectorFields=null;
    const n=selectedIds.size;
    if(n>1){let first=Infinity,last=0,low=Infinity,high=-Infinity;
      for(const item of project.events)if(selectedIds.has(item.id)){first=Math.min(first,item.start);last=Math.max(last,item.start+item.duration);const b=bounds(item);low=Math.min(low,b.low);high=Math.max(high,b.high);}
      $('selection-summary').textContent=n+' events · '+fmt(first)+'–'+fmt(last)+' s · '+fmt(hz(low))+'–'+fmt(hz(high))+' Hz';
    }else $('selection-summary').textContent=project.events.length+' events · '+fmt(durationCache)+' s';
    $('selection-summary').hidden=false;return;
  }
  $('selection-summary').hidden=true;
  if(!force&&e===inspectorEvent&&reference===inspectorReference)return;
  inspectorEvent=e;inspectorReference=reference;
  $('inspector-title').textContent=e.pitchCurve.length===1?'Selected note':'Selected curve';
  $('event-start').value=String(e.start);$('event-duration').value=String(e.duration);
  $('event-hz').value=String(hz(e.pitchCurve[0].pitch));$('event-gain').value=String(e.amplitude);
  // Capture the DOM's actual displayed strings, not a numeric round trip.
  // Firefox/WebKit may round valueAsNumber differently from String(binary64).
  inspectorFields=Object.fromEntries(['start','duration','hz','gain'].map(key=>[key,$('event-'+key).value]));
  $('event-relative').textContent=(e.pitchCurve[0].pitch-hzToPitch(reference.rootHz)).toFixed(3)+' cents relative to root'+
    (e.pitchCurve.length>1?' · First pitch transposes the whole curve; duration stretches it.':'');
}
function drawEvents(){
  if(pendingPaint){cancelAnimationFrame(pendingPaint);pendingPaint=0;}
  const preview=gesture?.previewEvent, previews=gesture?.previewEvents, key=[view.start,view.span,view.low,view.range,plot.left,plot.right].join('/');
  const nativeProject=canonical().project;if(nativeProject!==identityKindsProject){identityKindsProject=nativeProject;identityKinds=new Map(nativeProject.events.map(e=>[nativeEventId(e),isPitchAnchoredContour(e)?e.pitchAnchor.kind:'absolute']));}
  const visible=new Set();
  let previous=null;
  for(const stored of project.events){
    const e=previews?.get(stored.id)??(preview?.id===stored.id?preview:stored);
    if(!isVisible(e))continue;
    visible.add(e.id);
    let entry=rendered.get(e.id);
    if(!entry){
      const group=node('g'),path=node('path',{'data-event-id':e.id,class:'event'}),
        hit=node('path',{'data-hit-id':e.id,class:'event-hit'});
      group.append(path,hit);entry={group,path,hit};rendered.set(e.id,entry);
    }
    if(entry.event!==e||entry.key!==key){
      const d=eventPath(e);entry.path.setAttribute('d',d);entry.hit.setAttribute('d',d);
      entry.event=e;entry.key=key;
    }
    const identityKind=identityKinds.get(e.id)??'absolute';if(entry.identityKind!==identityKind){entry.path.dataset.pitchIdentity=identityKind;entry.path.classList.toggle('identity-bound',identityKind!=='absolute');entry.identityKind=identityKind;}
    const active=selectedIds.has(e.id);
    if(entry.active!==active){entry.path.classList.toggle('selected',active);entry.active=active;}
    if(entry.tool!==tool){entry.hit.style.display=tool==='select'?'':'none';entry.tool=tool;}
    const next=previous?previous.nextSibling:events.firstChild;
    if(next!==entry.group)events.insertBefore(entry.group,next??handles);
    previous=entry.group;
  }
  for(const [id,entry] of rendered)if(!visible.has(id)){entry.group.remove();rendered.delete(id);}
  handles.replaceChildren();draftLayer.replaceChildren();
  if(tool==='select'&&selected){
    const e=previews?.get(selected)??(preview?.id===selected?preview:findEvent(project,selected));
    if(e&&isVisible(e)){
      const rect=svg.getBoundingClientRect(),w=14*1000/rect.width,h=22*440/rect.height;
      const left=x(e.start),right=x(e.start+e.duration);
      // For short events, keep the handles distinct and use the inspector for sub-pixel edits.
      const grip=Math.min(w,Math.max(2,(right-left)*.45));
      for(const [side,px,py] of [['left',left,y(e.pitchCurve[0].pitch)],['right',right,y(e.pitchCurve.at(-1).pitch)]]){
        handles.append(node('rect',{x:px-grip/2,y:py-h/2,width:grip,height:h,rx:2,class:'handle',
          ...(side==='right'?{'data-resize-id':e.id}:{'data-left-resize-id':e.id})}));
      }
    }
  }
  if(tonalGhosts)for(const e of tonalGhosts.slice(0,128))if(isVisible(e))draftLayer.append(node('path',{d:eventPath(e),class:'tonal-preview-ghost','data-tonal-ghost':e.id}));
  let transformOffscreen=0;if(transformGhosts)for(const e of transformGhosts){if(isVisible(e))draftLayer.append(node('path',{d:eventPath(e),class:'transform-preview-ghost','data-transform-ghost':e.id}));else transformOffscreen++;}
  $('transform-viewport-note').textContent=transformOffscreen?transformOffscreen+' preview event(s) outside the visible range; adjust the viewport to inspect them.':'';
  if(identityGhosts)for(const e of identityGhosts)if(isVisible(e))draftLayer.append(node('path',{d:eventPath(e),class:'identity-preview-ghost','data-identity-ghost':e.id}));
  if(gesture?.draft)draftLayer.append(node('path',{d:eventPath(gesture.prepared?findEvent(gesture.prepared.realized,gesture.id):gesture.draft),class:'event draft'}));
  if(gesture?.marquee){
    const r=gesture.marquee;
    draftLayer.append(node('rect',{x:x(r.left),y:y(r.high),width:x(r.right)-x(r.left),
      height:y(r.low)-y(r.high),class:'marquee','pointer-events':'none'}));
  }
  $('delete').disabled=selectedIds.size===0;$('retune').disabled=!selected||isPitchAnchoredContour(findNative(canonical(),selected));
  $('select-all').disabled=!project.events.length;$('fit-selection').disabled=!selectedIds.size;
  $('selection').textContent=selectedIds.size===0?'No selection':selectedIds.size===1?
    '1 event selected':selectedIds.size+' events selected';
  // Overlap cycling is for individual events, not a group operation.
  const ids=new Set(project.events.map(e=>e.id));
  overlapIds=overlapIds.filter(id=>ids.has(id));
  $('cycle-selection').hidden=tool!=='select'||selectedIds.size!==1||overlapIds.length<2;
  syncAddSelection();
  syncInspector();
}
function hitCandidates(p){
  const rect=svg.getBoundingClientRect(),sx=rect.width/1000,sy=rect.height/440;
  const px=p.x*sx,py=p.y*sy,candidates=[];
  for(const [id,entry] of rendered){
    const e=entry.event, points=e.pitchCurve;
    let ax=x(e.start)*sx,ay=y(points[0].pitch)*sy,dist=Infinity;
    for(let i=1;i<=points.length;i++){
      const point=points[i], bx=x(e.start+(point?.offsetSeconds??e.duration))*sx,
        by=y(point?.pitch??points.at(-1).pitch)*sy;
      dist=Math.min(dist,segmentDistance(px,py,ax,ay,bx,by));ax=bx;ay=by;
    }
    if(dist<=12)candidates.push({id,dist});
  }
  candidates.sort((a,b)=>a.dist-b.dist||(Number(selectedIds.has(b.id))-Number(selectedIds.has(a.id))));
  return candidates.map(c=>c.id);
}
function insidePlot(p){return p.x>=plot.left&&p.x<=plot.right&&p.y>=plot.top&&p.y<=plot.bottom;}
function effectivePitch(raw){const g=gesture;const current=g?.tool==='note'?g.startPitch:(g?.previewEvents?.get(g.id)?.pitchCurve[0].pitch??g?.previewEvent?.pitchCurve[0].pitch);
 if(current!==undefined)return current;
 if(!['note','curve'].includes(tool))return raw;
 try{return activeSnap(raw).pitch;}catch{return raw;}
}
function readout(p){
  if(!insidePlot(p))return;
  const raw=pitchAtY(p.y),t=timeAt(p.x),g=gesture,pitch=effectivePitch(raw);
  const event=g?.draft??g?.previewEvents?.get(g.id)??g?.previewEvent;
  $('pointer-readout').textContent=t.toFixed(4)+' s · '+hz(pitch).toFixed(4)+' Hz · '+(pitch-hzToPitch(reference.rootHz)).toFixed(3)+' cents from root'+(event?' · Duration '+event.duration.toFixed(4)+' s':'');
}
// The floating tooltip uses literal pointer coordinates; if the active tool
// draws or moves at a different pitch, show that effective pitch separately.
let gridPointer=null;
function hideGridTooltip(){gridPointer=null;$('grid-tooltip').hidden=true;}
function refreshGridTooltip(){
 if(!gridPointer)return;
 const p=point(gridPointer),overlay=$('grid-tooltip');
 if(!insidePlot(p)||!svg.contains(document.elementFromPoint(gridPointer.clientX,gridPointer.clientY))){hideGridTooltip();return;}
 const raw=pitchAtY(p.y),effective=effectivePitch(raw);
 $('tooltip-time').textContent=timeAt(p.x).toFixed(4)+' s';
 $('tooltip-hz').textContent=hz(raw).toFixed(4)+' Hz';
 const extra=$('tooltip-effective');extra.hidden=Math.abs(raw-effective)<1e-7;
 if(!extra.hidden)extra.textContent=(gesture?.tool==='move'||gesture?.tool==='resize'?'Event: ':'Draw: ')+hz(effective).toFixed(4)+' Hz';
 const tonal=$('tooltip-tonal');let description='';
 if(['note','curve'].includes(tool)&&host.snapshot().settings.snapSource==='tonal'){try{description=describeGuide(activeSnap(raw));}catch(e){description=e.message;}}
 else{const tolerance=view.range*8/Math.max(1,svg.getBoundingClientRect().height*390/440),nearest=visibleTonalGuides.reduce((a,g)=>!a||Math.abs(g.pitch-raw)<Math.abs(a.pitch-raw)?g:a,null);if(nearest&&Math.abs(nearest.pitch-raw)<=tolerance)description=describeGuide(nearest);}
 tonal.hidden=!description;tonal.textContent=description;
 overlay.hidden=false;
 const where=tooltipPosition({x:gridPointer.clientX,y:gridPointer.clientY},{width:overlay.offsetWidth,height:overlay.offsetHeight},{width:innerWidth,height:innerHeight},{gap:gridPointer.pointerType==='touch'?24:14});
 overlay.style.left=where.x+'px';overlay.style.top=where.y+'px';
}
function trackGridPointer(e){gridPointer={clientX:e.clientX,clientY:e.clientY,pointerType:e.pointerType};refreshGridTooltip();}
function queueEvents(){if(!pendingPaint)pendingPaint=requestAnimationFrame(()=>{pendingPaint=0;drawEvents();});}
function drawCursor(){
  cursor.replaceChildren();
  if(position>=view.start&&position<=view.start+view.span){
    const px=x(position);
    cursor.append(node('line',{x1:px,x2:px,y1:plot.top,y2:plot.bottom,class:'playhead'}),
      node('path',{d:'M'+(px-5)+' 23H'+(px+5)+'L'+px+' 29Z',fill:'var(--cursor)'}));
  }
  $('position').textContent=position.toFixed(2)+' s';
  if(!seekDraft)$('seek').value=String(Number(position.toFixed(4)));
  updateNavigatorMarker();
}
function render(){drawGrid();drawEvents();drawCursor();refreshGridTooltip();}
function transportActive(){return ['playing','starting'].includes(transport.snapshot().state);}
function syncTransportControls(active=transportActive()){
  $('play').disabled=active;$('pause').disabled=!active;
  for(const id of ['sync-delay','apply-sync','reset-sync'])$(id).disabled=active;
  updateSyncInfo();
}
function updateSyncInfo(){
  const reported=audio.outputLatency();
  $('sync-info').textContent=(Number.isFinite(reported)?'Browser buffering: '+Math.round(reported)+' ms. ':'Audio not initialized. ')+'Extra delay: '+audio.getAdditionalOutputDelayMs()+' ms.';
}
function applySyncDelay(value){
  if(transportActive())return;
  try{audio.setAdditionalOutputDelayMs(value);$('sync-delay').value=String(value);updateSyncInfo();}
  catch(error){status('Audio sync: '+error.message,true);$('sync-delay').value=String(audio.getAdditionalOutputDelayMs());}
}
$('audio-sync').addEventListener('toggle',updateSyncInfo);
$('apply-sync').addEventListener('click',()=>applySyncDelay($('sync-delay').valueAsNumber));
$('reset-sync').addEventListener('click',()=>applySyncDelay(0));
$('sync-delay').addEventListener('keydown',e=>{
 if(e.key==='Enter'){e.preventDefault();applySyncDelay($('sync-delay').valueAsNumber);}
 else if(e.key==='Escape'){e.preventDefault();$('sync-delay').value=String(audio.getAdditionalOutputDelayMs());}
});
function transportChanged(info){
  position=info.position;
  const active=info.state==='playing'||info.state==='starting';
  syncTransportControls(active);
  cancelAnimationFrame(frame);drawCursor();
  if(info.reason==='starting')playbackStatus('Preparing audio…');
  else if(info.reason==='playing'){playbackStatus('Playing.');frameTick();}
  else if(info.reason==='finished')playbackStatus('Playback finished.');
  else if(info.reason==='empty')playbackStatus('Draw a note or curve first.');
  else if(info.reason==='interrupted')playbackStatus('Audio interrupted. Press Play to resume.',true);
  else if(info.reason==='cancelled')playbackStatus('Audio cancelled. Press Play to resume.',true);
  else if(info.error)playbackStatus('Playback: '+info.error.message,true);
  else if(info.reason==='paused')playbackStatus('Paused.');
  else if(info.reason==='stopped')playbackStatus('Stopped.');
  else if(info.reason==='seek')playbackStatus('Position set.');
}
function stopPlayback(reset=false){
  if(reset)transport.stop();else if(transportActive())transport.pause();
}
function frameTick(){
  if(transport.snapshot().state!=='playing')return;
  position=transport.currentPosition();
  if(!navGesture&&$('follow-playhead').checked&&(position<view.start||position>view.start+view.span*.9)){
    setView({...view,start:Math.max(0,position-view.span*.15)});
  }else drawCursor();
  frame=requestAnimationFrame(frameTick);
}
async function play(){
  if(transportActive())return;
  try{
    if(!playbackEnd()){playbackStatus('Draw a note or curve first, or enable click-only metronome.');return;}
    await transport.play(project);
  }catch(e){playbackStatus(e.message,true);}
}
function pausePlayback(){if(transportActive()){stopPlayback();playbackStatus('Paused.');}}
function togglePlayback(){if(transportActive())pausePlayback();else void play();}
function seek(t){
  if(!Number.isFinite(t)||t<0){status('Enter a finite, nonnegative playback position.',true);return;}
  const resume=['playing','starting'].includes(transport.snapshot().state);
  try{const end=playbackEnd();void transport.seek(Math.max(0,t),project);
  if(!resume||t>=end)playbackStatus('Position set.');}catch(e){playbackStatus(e.message,true);}
}
function abortGesture(){
  if(!gesture)return;
  const g=gesture;gesture=null;g.voice?.release();if(g.prepared)host.cancel(g.prepared);
  if(g.selectionBefore){setSelection(g.selectionBefore);overlapIds=g.overlapBefore;}
  if(g.tool==='seek'){void transport.seek(g.origin,project);playbackStatus('Seek cancelled.');}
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
    let end=snapTime(g.lastTime),start=Math.min(g.startTime,end),finish=Math.max(g.startTime,end);
    if(timeSnapEnabled()&&finish-start<MIN_DURATION)finish=snapTime(start+MIN_DURATION,{direction:'next',minSeconds:start+MIN_DURATION});
    return createNote({id:g.id,start,duration:Math.max(MIN_DURATION,finish-start),pitch:g.startPitch});
  }
  const last=g.points.at(-1);
  if(!timeSnapEnabled())return createEvent({id:g.id,start:g.startTime,duration:Math.max(MIN_DURATION,last.offsetSeconds),amplitude:.14,pitchCurve:g.points});
  // Sample the actual gesture, then map its entire trajectory onto the snapped
  // interval. Moving the onset earlier/later must not insert a held pitch or
  // discard the part drawn before the snapped onset.
  const min=g.startTime+MIN_DURATION;
  // When onset snaps forward, the raw pointer may still precede it. Query
  // at least the minimum release time so the next eligible guide exists.
  const end=snapTime(Math.max(min,g.rawStartTime+last.offsetSeconds),{minSeconds:min});
  const duration=end-g.startTime;
  const pitchCurve=last.offsetSeconds===0?g.points:g.points.map((p,i)=>({
    offsetSeconds:i===g.points.length-1?duration:(p.offsetSeconds/last.offsetSeconds)*duration,pitch:p.pitch
  }));
  return createEvent({id:g.id,start:g.startTime,duration,amplitude:.14,pitchCurve});
}
function prepareGesture(g){
 const doc=canonical(),opts={snap:timeSnapEnabled(),selection:rhythmSelection('snap'),guideBeats:g.guideBeats};
 if(g.draft)g.prepared=host.prepare(drawCommand(doc,g.draft,$('rhythm-new-anchor').value,opts));
 else if(g.previewEvent){
  g.prepared=host.prepare(resizeCommand(doc,g.original,g.side,g.previewEvent,opts));
  g.previewEvent=findEvent(g.prepared.realized,g.id);
 }else if(g.moveCommand){
  g.prepared=host.prepare(g.moveCommand);
  g.previewEvents=new Map(g.prepared.realized.events.filter(e=>g.originals.some(o=>o.id===e.id)).map(e=>[e.id,e]));
 }
}
function updateGesture(e){
  const g=gesture;if(!g||e.pointerId!==g.pointer)return;
  const p=point(e),t=timeAt(p.x),rawPitch=pitchAtY(p.y);
  if(g.tool==='seek'){g.target=t;position=t;drawCursor();return;}
  try{
    if(g.prepared)host.cancel(g.prepared);g.prepared=null;g.moveCommand=null;g.lastPointer={x:e.clientX,y:e.clientY};if(g.guideBeats){const onset=g.guideBeats.get(g.startTime);g.guideBeats.clear();if(onset!==undefined)g.guideBeats.set(g.startTime,onset);}
    const pitch=g.tool==='curve'?activeSnap(rawPitch).pitch:rawPitch;
    if(g.tool==='note'){g.lastTime=t;g.draft=createDraft(g);}
    else if(g.tool==='curve'){
      const offset=t-g.rawStartTime,last=g.points.at(-1);
      if(offset>last.offsetSeconds&&g.points.length<MAX_POINTS){
        g.points.push({offsetSeconds:offset,pitch});retune(g,pitch);
      }
      g.draft=createDraft(g);
    }else if(g.tool==='marquee'){
      if(Math.hypot(e.clientX-g.clientX,e.clientY-g.clientY)>=3)g.dragged=true;
      if(g.dragged){
        g.marquee=selectionRect(g.startTime,g.startPitch,t,rawPitch);
        setSelection(marqueeIds(project.events,g.marquee,g.additive?g.selectionBefore:[]));
      }
    }else if(g.tool==='toggle'){
      // A modifier click toggles membership; it cannot accidentally move music.
    }else if(g.tool==='move'){
      if(Math.hypot(e.clientX-g.clientX,e.clientY-g.clientY)>=3)g.dragged=true;
      if(g.dragged){
        stopPlayback();
        g.moveCommand=moveCommand(canonical(),g.originals,g.original.pitchCurve[0].pitch,g.bounds,t-g.startTime,rawPitch-g.startPitch,reference,
         {vertical:Math.abs(e.clientY-g.clientY)>=2,horizontal:e.clientX!==g.clientX,snap:timeSnapEnabled(),pitchSource:host.snapshot().settings.snapSource,pitchSnap:(p,min,max)=>activeSnap(p,min,max).pitch});
        g.previewEvents=null;
      }
    }else if(g.tool==='resize'){
      if(e.clientX!==g.clientX)stopPlayback();
      const original=g.original,min=Math.min(MIN_DURATION,original.duration);
      let edge=g.side==='left'?original.start:original.start+original.duration;
      let target=edge+t-g.startTime;
      if(e.clientX!==g.clientX&&timeSnapEnabled()){
        target=g.side==='left'?snapTime(Math.max(0,Math.min(target,original.start+original.duration-min)),{maxSeconds:original.start+original.duration-min}):snapTime(Math.max(original.start+min,target),{minSeconds:original.start+min});
      }
      g.previewEvent=e.clientX===g.clientX?null:(g.side==='left'?resizeFromLeft(original,target,MIN_DURATION):stretchedEvent(original,Math.max(min,target-original.start)));
    }
    prepareGesture(g);if(g.tool==='move'&&g.previewEvents)retune(g,g.previewEvents.get(g.id).pitchCurve[0].pitch);g.error=null;readout(p);queueEvents();
  }catch(err){if(g.prepared)host.cancel(g.prepared);g.error=err;g.prepared=null;g.previewEvent=null;g.previewEvents=null;status(err.message,true);queueEvents();}
}
svg.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(gesture)return;
  const p=point(e);
  if(p.x>=plot.left&&p.x<=plot.right&&p.y>=0&&p.y<plot.top&&!panPointers.size){
    e.preventDefault();svg.focus({preventScroll:true});
    const snapshot=transport.snapshot(),resume=['playing','starting'].includes(snapshot.state);
    if(resume)stopPlayback();
    gesture={pointer:e.pointerId,tool:'seek',origin:snapshot.position,target:timeAt(p.x),resume};
    svg.setPointerCapture(e.pointerId);position=gesture.target;drawCursor();playbackStatus('Seeking…');return;
  }
  if(tool==='pan'){beginPan(e);return;}
  if(p.x<plot.left||p.x>plot.right||p.y>plot.bottom)return;
  e.preventDefault();svg.focus({preventScroll:true});
  if(p.y<plot.top)return;
  const t=timeAt(p.x),pitch=pitchAtY(p.y);
  if(tool==='select'){
    const selectionBefore=[...selectedIds],overlapBefore=overlapIds.slice();
    const additive=e.shiftKey||(touchSelection.matches&&e.pointerType!=='mouse'&&$('add-selection').checked);
    const left=e.target.closest('[data-left-resize-id]')?.dataset.leftResizeId;
    const resize=additive?null:left??e.target.closest('[data-resize-id]')?.dataset.resizeId;
    overlapIds=hitCandidates(p);
    const hit=resize??overlapIds[0];
    const common={pointer:e.pointerId,startTime:t,startPitch:pitch,clientY:e.clientY,clientX:e.clientX,
      selectionBefore,overlapBefore,additive,guideBeats:new Map()};
    if(!hit){
      if(!additive)setSelection([]);
      gesture={...common,tool:'marquee'};
    }else if(additive){
      gesture={...common,tool:'toggle',id:hit};
    }else{
      if(!selectedIds.has(hit))setSelection([hit]);
      const original=findEvent(project,hit);
      const originals=project.events.filter(e=>selectedIds.has(e.id));
      gesture={...common,tool:resize?'resize':'move',side:left?'left':'right',id:hit,original,originals,bounds:groupBounds(originals)};
      if(!resize&&originals.length===1&&!transportActive())beginAudition(gesture,original.pitchCurve[0].pitch);
    }
  }else{
    const selectionBefore=[...selectedIds],overlapBefore=overlapIds.slice();
    let drawn;try{drawn=activeSnap(pitch).pitch;}catch(err){status(err.message,true);drawEvents();return;}
    stopPlayback();setSelection([]);overlapIds=[];
    let onset;try{onset=snapTime(t);}catch(err){status(err.message,true);return;}
    gesture={pointer:e.pointerId,tool,id:freshId(),startTime:onset,rawStartTime:t,lastTime:onset,startPitch:drawn,selectionBefore,overlapBefore,
      points:[{offsetSeconds:0,pitch:drawn}],guideBeats:new Map()};
    try{if(isReferenceCollection(history.snapshot().value.rhythm)&&timeSnapEnabled())snapTime(t);gesture.draft=createDraft(gesture);prepareGesture(gesture);}catch(err){gesture=null;setSelection(selectionBefore);overlapIds=overlapBefore;status(err.message,true);drawEvents();return;}
    beginAudition(gesture,drawn);
  }
  svg.setPointerCapture(e.pointerId);drawEvents();
});
svg.addEventListener('pointermove',e=>{if(panPointers.has(e.pointerId))movePan(e);else if(gesture)updateGesture(e);else readout(point(e));trackGridPointer(e);});
svg.addEventListener('pointerdown',trackGridPointer);
svg.addEventListener('pointerup',e=>{if(e.pointerType==='touch')hideGridTooltip();else trackGridPointer(e);});
for(const type of ['pointerleave','pointercancel','lostpointercapture'])svg.addEventListener(type,hideGridTooltip);
window.addEventListener('scroll',hideGridTooltip,true);
window.addEventListener('blur',hideGridTooltip);
document.addEventListener('visibilitychange',hideGridTooltip);
document.addEventListener('pointerdown',e=>{if(!svg.contains(e.target))hideGridTooltip();},true);
svg.addEventListener('pointerup',e=>{
  if(panPointers.has(e.pointerId)){endPan(e);return;}
  if(!gesture||gesture.pointer!==e.pointerId)return;
  if(!gesture.lastPointer||gesture.lastPointer.x!==e.clientX||gesture.lastPointer.y!==e.clientY)updateGesture(e);
  const g=gesture;gesture=null;g.voice?.release();
  if(g.tool==='seek'){
    if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
    void transport.seek(g.target,project);
    if(g.resume){try{if(g.target<playbackEnd())void transport.play(project);}catch(e){playbackStatus(e.message,true);}}
    return;
  }
  try{
    if(g.error)throw g.error;
    if(g.draft){if(!g.prepared)throw Error('Missing validated draw preview.');assignPrepared(g.prepared,'Draw event');setSelection([g.id]);editNotice('Event added.');}
    else if(g.tool==='toggle'){
      const ids=new Set(g.selectionBefore);if(!ids.delete(g.id))ids.add(g.id);setSelection(ids);
    }else if(g.tool==='move'){
      if(!g.dragged)setSelection([g.id]);
      else if(g.previewEvents&&g.prepared&&assignPrepared(g.prepared,'Move '+eventCount(g.originals.length)))
        editNotice(g.originals.length===1?'Event moved.':'Moved '+g.originals.length+' events.');
    }else if(g.previewEvent&&g.prepared&&assignPrepared(g.prepared,'Resize event'))editNotice('Event resized.');
  }catch(err){if(g.selectionBefore){setSelection(g.selectionBefore);overlapIds=g.overlapBefore;}status(err.message,true);}
  if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);
  render();
});
svg.addEventListener('pointercancel',e=>{if(panPointers.has(e.pointerId))endPan(e);if(gesture?.pointer===e.pointerId)abortGesture();});
svg.addEventListener('lostpointercapture',e=>{if(panPointers.has(e.pointerId))endPan(e);if(gesture?.pointer===e.pointerId)abortGesture();});
function syncAddSelection(){
 const available=tool==='select'&&touchSelection.matches;
 $('add-option').hidden=!available;$('add-selection').disabled=!available;
 if(!available)$('add-selection').checked=false;
}
touchSelection.addEventListener('change',()=>{syncAddSelection();updateToolHint();});
function updateToolHint(){
 $('hint').textContent=tool==='note'?'Drag to draw a note.':tool==='curve'?'Draw a curve from left to right.':tool==='pan'?'Drag to pan; pinch to zoom.':touchSelection.matches?'Drag to select; Add selection extends or toggles.':'Drag to select; Shift extends or toggles.';
}
function setTool(next){
  if(next===tool)return;
  endNavigator(false);abortGesture();clearPan();tool=next;overlapIds=[];svg.classList.toggle('select',tool==='select');svg.classList.toggle('pan',tool==='pan');
  for(const button of document.querySelectorAll('[data-tool]'))button.setAttribute('aria-pressed',String(button.dataset.tool===tool));
  updateToolHint();
  drawEvents();refreshGridTooltip();
}
function deleteSelected(){
  abortGesture();if(!selectedIds.size)return;
  stopPlayback();const n=selectedIds.size;
  applyCommand({kind:'delete',ids:[...selectedIds]},'Delete '+eventCount(n));setSelection([]);overlapIds=[];
  editNotice(n===1?'Event deleted.':'Deleted '+n+' events.');render();
}
for(const b of document.querySelectorAll('[data-tool]'))b.addEventListener('click',()=>setTool(b.dataset.tool));
$('delete').addEventListener('click',deleteSelected);
function selectAll(){abortGesture();clearPan();setTool('select');setSelection(project.events.map(e=>e.id));overlapIds=[];drawEvents();}
$('select-all').addEventListener('click',selectAll);
$('undo').addEventListener('click',()=>changeHistory('undo'));
$('redo').addEventListener('click',()=>changeHistory('redo'));
$('play').addEventListener('click',()=>{abortGesture();clearPan();void play();});
$('pause').addEventListener('click',()=>{abortGesture();clearPan();pausePlayback();});
function stopAndReset(){seekDraft=false;endNavigator(false);abortGesture();clearPan();stopPlayback(true);audio.stopAll();playbackStatus('Stopped.');}
$('stop').addEventListener('click',stopAndReset);
$('center-playhead').addEventListener('click',()=>setView({...view,start:Math.max(0,position-view.span/2)}));
let priorPropertiesOpen=true;
function toggleCanvasFocus(){const button=$('focus-canvas'),active=button.getAttribute('aria-pressed')==='true';
 if(active){document.querySelector('main').classList.remove('canvas-focus');$('properties').open=priorPropertiesOpen;}
 else{priorPropertiesOpen=$('properties').open;$('properties').open=false;document.querySelector('main').classList.add('canvas-focus');}
 button.setAttribute('aria-pressed',String(!active));button.textContent=active?'Focus canvas':'Exit focus';
 svg.focus({preventScroll:true});
}
$('focus-canvas').addEventListener('click',toggleCanvasFocus);
$('seek').addEventListener('input',()=>{seekDraft=true;});
function commitSeek(){const t=$('seek').valueAsNumber;seekDraft=false;abortGesture();seek(t);drawCursor();drawNavigators();}
let skipSeekChange=false;
$('seek').addEventListener('change',()=>{if(!skipSeekChange)commitSeek();});
$('seek').addEventListener('blur',()=>{seekDraft=false;drawCursor();});
$('seek').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='Escape'){
 e.preventDefault();skipSeekChange=true;
 if(e.key==='Enter'&&seekDraft)commitSeek();else{seekDraft=false;drawCursor();}
 $('seek').blur();skipSeekChange=false;svg.focus({preventScroll:true});
}});
$('audition').addEventListener('change',()=>{if(!$('audition').checked){gesture?.voice?.release();if(gesture)gesture.voice=null;audio.cancelGroup('draw');}});
document.addEventListener('keydown',e=>{
  // Preserve native keyboard activation of contextual controls. Space on
  // a focused button/summary must not toggle transport.
  if((e.code==='Space'||e.key===' '||e.key==='Enter')&&e.target.closest?.('button,summary,a[href]')&&e.target.closest?.('.transform-panel,.identity-panel,.tonal-panel'))return;
  if(e.defaultPrevented||e.isComposing||e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable=false])'))return;
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='a'){
    e.preventDefault();if(!e.repeat)selectAll();return;
  }
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();changeHistory(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo');return;
  }
  if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();if(!e.repeat)deleteSelected();return;}
  if(e.key==='Escape'){e.preventDefault();if(navGesture){endNavigator(true);return;}if(gesture||panPointers.size){abortGesture();clearPan();}else{setSelection([]);overlapIds=[];drawEvents();}return;}
  if(!e.ctrlKey&&!e.metaKey&&!e.altKey){
    const shortcuts={n:'note',c:'curve',v:'select',h:'pan'};
    if(shortcuts[e.key.toLowerCase()]){e.preventDefault();setTool(shortcuts[e.key.toLowerCase()]);}
    else if(e.code==='Space'||e.key===' '){e.preventDefault();if(!e.repeat){abortGesture();clearPan();togglePlayback();}}
    else if(e.key==='Home'){e.preventDefault();if(!e.repeat)stopAndReset();}
    else if(e.key.toLowerCase()==='f'){e.preventDefault();if(!e.repeat){if(e.shiftKey)toggleCanvasFocus();else fitView();}}
    else if(e.key==='ArrowLeft'){e.preventDefault();timePan(-.2);}
    else if(e.key==='ArrowRight'){e.preventDefault();timePan(.2);}
    else if(e.key==='ArrowUp'){e.preventDefault();pitchPan(.2);}
    else if(e.key==='ArrowDown'){e.preventDefault();pitchPan(-.2);}
  }
});
function setView(next,{navigation=false,explicit=false}={}){
  if(!navigation){endNavigator(false);abortGesture();clearPan();}
  const maxSpan=Math.max(120,Math.min(Number.MAX_VALUE,durationCache*1.1),view.span,explicit?next.span:0);
  const span=clamp(next.span,.25,maxSpan);
  const range=clamp(next.range,120,maxPitch-minPitch);
  const start=clamp(next.start,0,Number.MAX_VALUE-span);
  if(![start,span,next.low,range].every(Number.isFinite)||!Number.isFinite(start+span)||start+span<=start){status('View: numerical limits exceeded.',true);return;}
  view={start,span,low:clamp(next.low,minPitch,maxPitch-range),range};
  render();
}
function timePan(f){setView({...view,start:view.start+view.span*f});}
function pitchPan(f){setView({...view,low:view.low+view.range*f});}
function timeZoom(f,at=.5){const span=clamp(view.span*f,.25,Math.max(120,Math.min(Number.MAX_VALUE,durationCache*1.1),view.span));setView(anchoredView(view,{span,timeFraction:at}));}
function pitchZoom(f,at=.5){const range=clamp(view.range*f,120,maxPitch-minPitch);setView(anchoredView(view,{range,pitchFraction:at}));}
function fraction(p){return {t:clamp((p.x-plot.left)/plot.width,0,1),p:clamp((plot.bottom-p.y)/plot.height,0,1)};}
function panMetrics(){
  const a=[...panPointers.values()],p=a[0],q=a[1]??p;
  return {x:(p.x+q.x)/2,y:(p.y+q.y)/2,distance:Math.hypot(q.x-p.x,q.y-p.y)};
}
function resetPan(){panBase=panPointers.size?{...panMetrics(),view:{...view}}:null;}
function beginPan(e){
  const p=point(e);if(p.x<plot.left||p.x>plot.right||p.y<plot.top||p.y>plot.bottom||panPointers.size>=2)return;
  e.preventDefault();svg.focus({preventScroll:true});panPointers.set(e.pointerId,p);svg.setPointerCapture(e.pointerId);resetPan();
}
function movePan(e){
  panPointers.set(e.pointerId,point(e));if(!panBase)return;
  const m=panMetrics(),a=fraction(panBase),b=fraction(m),v=panBase.view;
  const scale=panPointers.size===2&&panBase.distance>0?panBase.distance/Math.max(1,m.distance):1;
  const span=clamp(v.span*scale,.25,Math.max(120,Math.min(Number.MAX_VALUE,durationCache*1.1),v.span));
  const range=clamp(v.range*scale,120,maxPitch-minPitch);
  setView(anchoredView(v,{timeFraction:a.t,pitchFraction:a.p,span,range,nextTimeFraction:b.t,nextPitchFraction:b.p}),{navigation:true});
}
function endPan(e){panPointers.delete(e.pointerId);if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);resetPan();}
function clearPan(){const ids=[...panPointers.keys()];panPointers.clear();panBase=null;for(const id of ids)if(svg.hasPointerCapture(id))svg.releasePointerCapture(id);}
for(const [id,fn] of Object.entries({'time-left':()=>timePan(-.4),'time-right':()=>timePan(.4),'time-in':()=>timeZoom(.65),'time-out':()=>timeZoom(1/.65),'pitch-down':()=>pitchPan(-.35),'pitch-up':()=>pitchPan(.35),'pitch-in':()=>pitchZoom(.65),'pitch-out':()=>pitchZoom(1/.65)}))$(id).addEventListener('click',fn);
svg.addEventListener('wheel',e=>{
  e.preventDefault();
  const p=point(e),f=fraction(p),zoom=e.ctrlKey||e.metaKey,delta=e.deltaY||e.deltaX;
  if(!delta)return;
  if(p.x>=plot.left&&p.x<=plot.right&&p.y<plot.top){if(zoom)timeZoom(delta>0?1.12:1/1.12,f.t);else timePan(delta>0?.15:-.15);return;}
  if(p.x<plot.left&&p.y>=plot.top&&p.y<=plot.bottom){if(zoom)pitchZoom(delta>0?1.12:1/1.12,f.p);else pitchPan(delta>0?-.12:.12);return;}
  if((e.ctrlKey||e.metaKey)&&e.shiftKey)pitchZoom(e.deltaY>0?1.12:1/1.12,f.p);
  else if(e.ctrlKey||e.metaKey)timeZoom(e.deltaY>0?1.12:1/1.12,f.t);
  else if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))timePan((e.deltaX||e.deltaY)>0?.15:-.15);
  else pitchPan(e.deltaY>0?-.12:.12);
},{passive:false});
function fitView(){timeExtent=0;setView(fitEvents(project.events,{all:true}));}
function fitSelection(){abortGesture();const selectedEvents=project.events.filter(e=>selectedIds.has(e.id));if(selectedEvents.length)setView(fitEvents(selectedEvents));}
$('fit').addEventListener('click',fitView);
$('fit-selection').addEventListener('click',fitSelection);
$('fit-time').addEventListener('click',()=>{timeExtent=0;const v=fitEvents(project.events,{all:true});setView({...view,start:v.start,span:v.span});});
$('fit-pitch').addEventListener('click',()=>{const v=fitEvents(project.events,{all:true});setView({...view,low:v.low,range:v.range});});
$('reset-camera').addEventListener('click',()=>{timeExtent=0;setView(fitEvents([],{all:true}));syncViewportFields(true);});
const rangeFields=[['view-start','start'],['view-end','end'],['view-low','lowHz'],['view-high','highHz']];
function syncViewportFields(force=false){
  const key=[view.start,view.span,view.low,view.range].join('/');
  if(!force&&key===viewportKey)return;
  const r=viewportRanges(view);
  for(const [id,name] of rangeFields)if(force||!viewportDirty.has(id))$(id).value=String(Number(r[name].toPrecision(12)));
  if(force)viewportDirty.clear();viewportKey=key;
  updateRangeActions();
}
function updateRangeActions(){document.querySelector('.viewport-apply').hidden=!viewportDirty.size;}
for(const [id] of rangeFields){
  $(id).addEventListener('input',()=>{viewportDirty.add(id);updateRangeActions();});
  $(id).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('viewport-form').requestSubmit();}else if(e.key==='Escape'){e.preventDefault();syncViewportFields(true);svg.focus({preventScroll:true});}});
}
$('reset-view').addEventListener('click',()=>syncViewportFields(true));
$('viewport-form').addEventListener('submit',e=>{
 e.preventDefault();
 try{
  const r=viewportRanges(view);
  for(const [id,name] of rangeFields)if(viewportDirty.has(id))r[name]=$(id).valueAsNumber;
  const next=viewportFromRanges(r);
  setView(next,{explicit:true});syncViewportFields(true);status('View range updated.');
 }catch(error){status('View: '+error.message,true);}
});
function navigatorLabel(value,axis){return axis==='pitch'?fmt(hz(value))+' Hz':fmt(value)+' s';}
function currentDomain(axis){
 if(axis==='time'&&navGesture?.axis==='time')return navGesture.domain;
 let extent=durationCache;try{extent=Math.max(extent,playbackEnd());}catch{}const domain=navigatorDomain(view,extent,axis,position,timeExtent);
 if(axis==='time')timeExtent=domain.max;
 return domain;
}
function drawNavigators(){
 for(const axis of ['time','pitch']){
  const track=$(axis+'-navigator'),window=track.querySelector('.navigator-window');
  const domain=currentDomain(axis);
  const interval=navigatorInterval(view,axis),f=intervalFractions(interval,domain);
  if(axis==='time'){window.style.left=f.low*100+'%';window.style.width=(f.high-f.low)*100+'%';track.dataset.extent=String(domain.max);$('time-domain-end').textContent=fmt(domain.max)+' s';$('time-domain-end').parentElement.hidden=interval.low===0&&Math.abs(interval.high-domain.max)<=Math.max(1e-10,domain.max*1e-12);}
  else{window.style.top=(1-f.high)*100+'%';window.style.height=(f.high-f.low)*100+'%';}
  for(const control of track.querySelectorAll('[data-nav-part]')){
   const part=control.dataset.navPart,value=part==='high'?interval.high:interval.low;
   const min=part==='high'?interval.low+domain.minSpan:domain.min;
   const max=part==='low'?interval.high-domain.minSpan:part==='body'?domain.max-(interval.high-interval.low):domain.max;
   control.setAttribute('aria-valuemin',String(Math.min(value,min)));control.setAttribute('aria-valuemax',String(Math.max(value,max)));
   control.setAttribute('aria-valuenow',String(value));control.setAttribute('aria-valuetext',navigatorLabel(value,axis));
   control.setAttribute('aria-orientation',axis==='time'?'horizontal':'vertical');
  }
 }
 updateNavigatorMarker();
}
function updateNavigatorMarker(){
 const domain=currentDomain('time'),track=$('time-navigator');
 // A seek beyond the old extent must redraw the window and marker together.
 if(Number(track.dataset.extent)!==domain.max){drawNavigators();return;}
 track.querySelector('.navigator-marker').style.left=clamp(position/domain.max,0,1)*100+'%';
}
function navigatorCoordinate(e,axis,rect){return axis==='time'?(e.clientX-rect.left)/rect.width:(rect.bottom-e.clientY)/rect.height;}
function endNavigator(cancel=false){
 if(!navGesture)return;
 const g=navGesture;navGesture=null;
 if(g.track.hasPointerCapture(g.pointer))g.track.releasePointerCapture(g.pointer);
 if(cancel)setView(g.view,{navigation:true,explicit:true});
 else drawNavigators();
}
for(const axis of ['time','pitch']){
 const track=$(axis+'-navigator');
 track.addEventListener('pointerdown',e=>{
  if(e.button!==0||navGesture)return;e.preventDefault();abortGesture();clearPan();
  const control=e.target.closest('[data-nav-part]');control?.focus({preventScroll:true});
  const part=control?.dataset.navPart??'body';
  const rect=track.getBoundingClientRect(),domain=currentDomain(axis),interval=navigatorInterval(view,axis);
  const coord=navigatorCoordinate(e,axis,rect);
  navGesture={axis,track,part,domain,interval,view:{...view},rect,coord,pointer:e.pointerId};
  track.setPointerCapture(e.pointerId);
  if(!e.target.closest('[data-nav-part]')){
   const delta=domain.min+coord*(domain.max-domain.min)-(interval.low+interval.high)/2;
   const next=dragInterval(interval,domain,'body',delta);
   navGesture.interval=next;setView(intervalView(view,axis,next),{navigation:true,explicit:true});
  }
 });
 track.addEventListener('pointermove',e=>{
  const g=navGesture;if(!g||g.pointer!==e.pointerId||g.axis!==axis)return;
  const delta=(navigatorCoordinate(e,axis,g.rect)-g.coord)*(g.domain.max-g.domain.min);
  setView(intervalView(g.view,axis,dragInterval(g.interval,g.domain,g.part,delta)),{navigation:true,explicit:true});
 });
 track.addEventListener('pointerup',e=>{const g=navGesture;if(g?.pointer!==e.pointerId)return;const delta=(navigatorCoordinate(e,axis,g.rect)-g.coord)*(g.domain.max-g.domain.min);setView(intervalView(g.view,axis,dragInterval(g.interval,g.domain,g.part,delta)),{navigation:true,explicit:true});endNavigator(false);});
 for(const name of ['pointercancel','lostpointercapture'])track.addEventListener(name,e=>{if(navGesture?.pointer===e.pointerId)endNavigator(true);});
 track.addEventListener('keydown',e=>{
  const part=e.target.dataset.navPart;if(!part||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(e.key))return;
  e.preventDefault();e.stopPropagation();
  const domain=currentDomain(axis),interval=navigatorInterval(view,axis);
  const sign=['ArrowRight','ArrowUp','PageUp'].includes(e.key)?1:-1;
  const delta=sign*(interval.high-interval.low)*(e.key.startsWith('Page')?.5:.1);
  setView(intervalView(view,axis,dragInterval(interval,domain,part,delta)),{explicit:true});
 });
}
$('cycle-selection').addEventListener('click',()=>{
  abortGesture();if(overlapIds.length<2)return;
  setSelection([overlapIds[(overlapIds.indexOf(selected)+1)%overlapIds.length]]);drawEvents();
});
$('reset-event').addEventListener('click',()=>syncInspector(true));
$('reset-reference').addEventListener('click',()=>syncReference());
for(const [form,reset] of [['inspector',()=>syncInspector(true)],['reference-form',()=>syncReference()]]){
 $(form).addEventListener('keydown',e=>{if(e.isComposing||!e.target.matches('input[type=number],input[type=text]'))return;
  if(e.key==='Enter'){e.preventDefault();$(form).requestSubmit();}
  else if(e.key==='Escape'){e.preventDefault();reset();svg.focus({preventScroll:true});}
 });
}
$('inspector').addEventListener('submit',e=>{
  e.preventDefault();const original=selected?findEvent(project,selected):null;if(!original)return;
  try{
    if(original!==inspectorEvent||!inspectorFields)throw Error('Stale inspector draft; reset the event fields.');
    const fields={};
    for(const [key,name] of [['start','start'],['duration','duration'],['hz','frequencyHz'],['gain','gain']]){
      const input=$('event-'+key);
      if(input.value!==inspectorFields[key])fields[name]=input.valueAsNumber;
    }
    const command=inspectorCommand(canonical(),original,fields,{snap:timeSnapEnabled(),selection:rhythmSelection('snap')});
    abortGesture();const plan=host.prepare(command);stopPlayback();assignPrepared(plan,'Numerical event edit');render();syncInspector(true);editNotice('Event updated.');
  }catch(error){status('Event: '+error.message,true);}
});
$('master-volume').addEventListener('input',()=>{
  const value=$('master-volume').valueAsNumber;audio.setMasterVolume(value);$('volume-value').textContent=Math.round(value*100)+'%';
});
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
function configureTonal(patch){
 abortGesture();host.configure(patch);syncReference(false);tonalEditor?.sync();identityEditor?.sync(selectedIds);transformEditor?.sync(selectedIds);drawGrid();drawEvents();refreshGridTooltip();
}
$('pitch-lock').addEventListener('change',()=>{
 const enabled=$('pitch-lock').checked,source=host.snapshot().settings.snapSource;
 if(source==='tonal'){configureTonal({snapSource:enabled?'tonal':'off'});return;}
 changeReference({...reference,snapEnabled:enabled},false);configureTonal({snapSource:enabled?'legacy':'off'});
});
$('retune').addEventListener('click',()=>{
  if(!selected)return;
  abortGesture();stopPlayback();
  try{
    applyCommand({kind:'retune-knots',ids:[selected],legacy:true},'Retune event');
    render();editNotice('Selected event retuned to period guides.');}
  catch(err){status('Retune: '+err.message,true);}
});
function downloadText(text,name){
 const url=URL.createObjectURL(new Blob([text],{type:'application/json'})),a=document.createElement('a');
 a.href=url;a.download=name;a.hidden=true;document.body.append(a);
 try{a.click();}catch(e){URL.revokeObjectURL(url);throw e;}finally{a.remove();}
 setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function exportWorkingCopy(upgrade=false){
 abortGesture();let token;
 try{
  const h=host.snapshot(),target=legacyHostTarget({...h.value,preferredFormat:h.saveFormat});
  try{token=host.beginSave({upgrade,legacyTarget:target});}
  catch(e){if(upgrade||e.code!=='EXPORT'||!window.confirm('This project cannot be saved losslessly in its legacy format. Upgrade the working file to v5?'))throw e;token=host.beginSave({upgrade:true});}
  downloadText(token.text,'xen-workstation.json');
  if(!host.completeSave(token,{success:true}))throw Error('Export requested, but working document changed; baseline unchanged.');
  $('file-options').open=false;updateDocumentUI();queueRecovery();void flushRecovery();status('Project export requested.');
 }catch(error){if(token)host.completeSave(token,{success:false});status('Export failed: '+error.message,true);}
}
function copyDescription(r){
 const parts=[];
 if(r.pitchContextOmitted)parts.push('Remove pitch context: '+r.removedRoots+' roots, '+r.removedReferences+' references, '+r.removedNominalMembers+' nominal members.');
 if(r.detachedEvents)parts.push('Detach '+r.detachedEvents+' anchored events; future retuning behavior lost.');
 if(r.flattenedBeatEvents)parts.push('Flatten '+r.flattenedBeatEvents+' beat events to seconds (0.1 cent tempo-warp tolerance).');
 if(r.tempoMapOmitted)parts.push('Omit tempo map.');
 if(r.rhythmOmitted)parts.push('Omit '+r.rhythmGridCountOmitted+' rhythmic grids.');
 if(!r.representable)parts.push('Target requires matching existing rhythmic grid structure.');
 return parts.join(' ')||'Lossless copy; working file and save baseline unchanged.';
}
function updateCopyReport(){
 const r=host.analyzeLegacyExport($('copy-format').value);
 $('copy-loss').textContent=copyDescription(r);$('export-copy').disabled=!r.representable;
}
$('copy-format').addEventListener('change',updateCopyReport);
$('save-v5').addEventListener('click',()=>exportWorkingCopy(true));
$('export-copy').addEventListener('click',()=>{
 try{const target=$('copy-format').value,r=host.analyzeLegacyExport(target);
  if(!r.representable)throw Error('Target is not representable.');
  if(!r.lossless&&!window.confirm(copyDescription(r)+' Export a separate flattened copy?'))return;
  const copy=host.exportLegacyCopy(target,{flatten:!r.lossless});
  downloadText(copy.text,target+'-copy.json');$('file-options').open=false;status('Separate copy export requested; working document unchanged.');
 }catch(e){status('Export copy: '+e.message,true);}
});
// A trusted touch pointerup is itself a user activation. Some mobile taps
// deliver pointerup/touchend but suppress the compatibility click after scroll.
const saveButton=$('save');
let saveTouch=null,skipSaveClick=false;
saveButton.addEventListener('pointerdown',e=>{
  skipSaveClick=false;saveTouch=e.pointerType==='touch'&&e.isPrimary?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
});
saveButton.addEventListener('pointermove',e=>{
  if(saveTouch?.id===e.pointerId&&Math.hypot(e.clientX-saveTouch.x,e.clientY-saveTouch.y)>10)saveTouch=null;
});
saveButton.addEventListener('pointercancel',()=>{saveTouch=null;});
saveButton.addEventListener('pointerup',e=>{
  const g=saveTouch;saveTouch=null;
  if(!g||g.id!==e.pointerId||!e.isTrusted||Math.hypot(e.clientX-g.x,e.clientY-g.y)>10||!saveButton.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
  skipSaveClick=true;exportWorkingCopy();
});
saveButton.addEventListener('click',e=>{
  if(skipSaveClick&&e.detail!==0){skipSaveClick=false;return;}
  skipSaveClick=false;exportWorkingCopy();
});
$('load').addEventListener('click',()=>{$('file').click();});
$('file').addEventListener('change',async()=>{
  const file=$('file').files?.[0];$('file').value='';
  if(!file)return;
  const request=++loadingRevision,baseVersion=host.snapshot().revision,token=host.beginLoad();
  status('Loading project…');
  try{
    if(file.size>MAX_FILE_BYTES)throw new RangeError('Project file exceeds 32 MiB.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if(request!==loadingRevision)return;
    if(host.snapshot().revision!==baseVersion){host.cancelLoad(token);status('Load cancelled; document changed while reading.');return;}
    // Preserve original bytes: File.text() silently replaces malformed UTF-8.
    const candidate=host.prepareLoad(token,bytes);
    if(!allowReplacement()){host.cancelLoad(candidate);status('Load cancelled; current project unchanged.');return;}
    try{host.commitLoad(candidate,{discardDirty:true});}catch(e){host.cancelLoad(candidate);throw e;}
    afterReplacement();void flushRecovery();status('Project loaded.');
  }catch(e){host.cancelLoad(token);if(request===loadingRevision)status('Load: '+e.message,true);}
});
window.addEventListener('blur',()=>{endNavigator(true);abortGesture();clearPan();});
window.addEventListener('pagehide',e=>{
  void flushRecovery();endNavigator(true);abortGesture();clearPan();stopPlayback();audio.stopAll();
  if(!e.persisted){transport.dispose();void audio.dispose().catch(()=>{});}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    void flushRecovery();
    const active=['playing','starting'].includes(transport.snapshot().state);
    endNavigator(true);abortGesture();clearPan();if(active)stopPlayback();audio.stopAll();
    if(active)playbackStatus('Playback paused while hidden.');
  }
});
new ResizeObserver(()=>{render();}).observe(svg);
identityEditor=createEventIdentityEditor(host,{
 onBegin:()=>{abortGesture();tonalEditor?.cancel();transformEditor?.cancel();},
 onCommit:(plan,label)=>{abortGesture();const changed=assignPrepared(plan,label);if(changed){stopPlayback();render();editNotice(label+'.');}},
 onPreview:ghosts=>{if(identityGhosts===ghosts)return;identityGhosts=ghosts;drawEvents();},onError:message=>status(message,true)
});
tonalEditor=createTonalEditor(host,{
 onBegin:()=>{abortGesture();identityEditor?.cancel();transformEditor?.cancel();},
 onCommit:(plan,label)=>{abortGesture();const changed=assignPrepared(plan,label);if(changed){stopPlayback();render();editNotice('Tonal reference transaction applied.');}},
 onSettings:configureTonal,
 onPreview:ghosts=>{if(tonalGhosts===ghosts)return;tonalGhosts=ghosts;drawEvents();},
 onError:message=>status(message,true)
});
transformEditor=createTransformEditor(host,{
 onBegin:()=>{abortGesture();identityEditor?.cancel();tonalEditor?.cancel();},
 onCommit:(plan,label)=>{abortGesture();const changed=assignPrepared(plan,label);if(changed){stopPlayback();render();editNotice(label+'.');}},
 onPreview:ghosts=>{if(transformGhosts===ghosts)return;transformGhosts=ghosts;drawEvents();},onError:message=>status(message,true)
});
applyHistory({queue:false});render();updateDocumentUI();syncTransportControls();updateToolHint();
installControlHelp($('control-tooltip'));
let storage=null;
try{storage=window.localStorage;storage.getItem(RECOVERY_KEY);}catch{storage=null;}
function recoveryStatus(info){
 $('recovery-status').textContent=info.message;$('recovery-status').dataset.state=info.state;
 $('recovery-message').textContent=info.message;
 $('recovery-indicator').textContent=['pending','restore'].includes(info.state)?'•':(['error','conflict','unavailable'].includes(info.state)?'!':'');
 $('recovery-menu').querySelector('summary').dataset.help='Local recovery: '+info.message;
}
function recoveryControls(){
 const r=recovery?.snapshot(),pending=!!r?.pending,select=$('recovery-source'),old=select.value;
 const options=[];
 const describe=(label,info)=>label+(info?.corrupt?' (corrupt)':info?' · '+new Date(info.savedAt).toLocaleString()+' · '+(info.dirty?'unsaved':'saved'):'');
 if(pending&&r.current)options.push(['current',describe('Current generation',r.currentInfo)]);
 if(pending&&r.previous)options.push(['previous',describe('Previous generation',r.previousInfo)]);
 if(pending&&r.legacy||recoveryFallback!==null)options.push(['legacy','Legacy local copy']);
 select.replaceChildren(...options.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;}));
 if(options.some(([value])=>value===old))select.value=old;
 $('recovery-source-label').hidden=!options.length||!!r?.conflict;
 $('restore-recovery').hidden=!options.length||!!r?.conflict;
 $('discard-recovery').hidden=!pending||!r?.available||r.conflict;
 $('export-recovery-raw').hidden=!(pending||r?.conflict||recoveryFallback!==null);
 $('reopen-recovery').hidden=!(r?.conflict||!r?.available);
 for(const id of ['restore-recovery','discard-recovery','export-recovery-raw','reopen-recovery','recovery-source'])$(id).disabled=recoveryBusy;
}
async function connectRecovery(){
 const generation=++recoveryInit;
 cancelRecoveryTimer();recovery?.dispose();recoveryStore?.close();recovery=null;recoveryStore=null;recoveryFallback=null;
 recoveryStatus({state:'initializing',message:'Opening local recovery…'});recoveryControls();
 try{
  if(!globalThis.crypto?.subtle||!globalThis.crypto?.randomUUID)throw Error('Recovery cryptography unavailable.');
  const db=await openRecoveryDatabase(),store=createIndexedRecoveryStore(db);
  if(generation!==recoveryInit){store.close();return;}
  recoveryStore=store;
  const next=await createTransactionalRecovery({store,legacyStorage:storage,onStatus:info=>{if(generation===recoveryInit)recoveryStatus(info);}});
  if(generation!==recoveryInit){next.dispose();store.close();return;}
  recovery=next;
  if(!next.snapshot().available)throw Error('Transactional recovery unavailable.');
  if(recoveryQueued||host.snapshot().dirty)queueRecovery();
 }catch{
  if(generation!==recoveryInit)return;
  recovery?.dispose();recoveryStore?.close();recovery=null;recoveryStore=null;
  try{recoveryFallback=storage?.getItem(RECOVERY_KEY)??null;}catch{}
  recoveryStatus({state:'unavailable',message:'Recovery unavailable. Save files manually.'+(recoveryFallback!==null?' Legacy copy available read-only.':'')});
 }
 recoveryControls();
}
async function recoveryChanged(){
 if(!recovery||recoveryBusy)return;
 const active=recovery;
 try{const ok=await active.externalChange();if(!ok&&active===recovery)recoveryControls();}catch{}
}
try{recoveryChannel=new BroadcastChannel('xen-workstation-recovery-v2');recoveryChannel.onmessage=()=>void recoveryChanged();}catch{}
window.addEventListener('focus',()=>void recoveryChanged());
$('restore-recovery').addEventListener('click',async()=>{
 if(recoveryBusy)return;
 const source=$('recovery-source').value;
 if(!allowReplacement())return;
 recoveryBusy=true;cancelRecoveryTimer();recoveryControls();
 try{
  if(recovery){
   const active=recovery,token=host.beginLoad();let candidate;
   try{
    const ticket=await active.read(source);
    if(!ticket){host.cancelLoad(token);return;}
    candidate=host.prepareValidatedLoad(token,ticket.value,{dirty:ticket.dirty});
    host.commitLoad(candidate,{discardDirty:true});
    // Publish the accepted in-memory state before awaiting storage I/O.
    // Any later edits are queued while acknowledgment is in flight.
    loadingRevision++;recoveryQueued=false;afterReplacement({queue:false});
    let acknowledged=false;
    try{acknowledged=await active.acknowledge(ticket);}catch{}
    if(acknowledged){$('recovery-menu').open=false;recoveryChannel?.postMessage('changed');status('Working copy restored.');}
    else status('Working copy restored in memory; recovery acknowledgment failed. Save a file manually.',true);
   }catch(e){host.cancelLoad(candidate??token);throw e;}
  }else if(source==='legacy'&&recoveryFallback!==null){
   const saved=decodeLegacyRecovery(recoveryFallback);replaceWorkingCopy(saved.value,{dirty:saved.dirty});$('recovery-menu').open=false;status('Working copy restored. Legacy storage unchanged; save a file manually.');
  }
 }catch(e){status('Recovery: '+e.message,true);}
 finally{recoveryBusy=false;if(recoveryQueued)queueRecovery();recoveryControls();}
});
$('discard-recovery').addEventListener('click',async()=>{
 if(recoveryBusy||!recovery||!window.confirm('Discard the previous local recovery copy?'))return;
 recoveryBusy=true;cancelRecoveryTimer();recoveryControls();
 try{if(await recovery.discard({confirmed:true})){$('recovery-menu').open=false;recoveryChannel?.postMessage('changed');recoveryQueued=true;}}
 catch(e){status('Recovery: '+e.message,true);}
 finally{recoveryBusy=false;if(recoveryQueued)queueRecovery();recoveryControls();}
});
$('export-recovery-raw').addEventListener('click',()=>{
 try{const copies=recovery?recovery.capturedRawCopies():{indexed:null,legacy:recoveryFallback};
  const raw=JSON.stringify(copies);downloadText(raw,'xen-recovery-raw.json');status('Raw recovery export requested.');
 }catch(e){status('Recovery export: '+e.message,true);}
});
$('reopen-recovery').addEventListener('click',()=>{if(!recoveryBusy&&window.confirm('Reconnect recovery without replacing the working project? Existing copies require explicit restore or discard.'))void connectRecovery();});
// File/recovery disclosures must not obstruct the existing controls.
for(const id of ['file-options','recovery-menu']){
 const menu=$(id);
 menu.addEventListener('toggle',()=>{if(menu.open)$(id==='file-options'?'recovery-menu':'file-options').open=false;});
 document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;},true);
 menu.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();menu.open=false;menu.querySelector('summary').focus();}});
}
void connectRecovery();
window.addEventListener('storage',e=>{if(e.key===RECOVERY_KEY||e.key===null)void recoveryChanged();});

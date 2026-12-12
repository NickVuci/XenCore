import {hzToPitch,pitchToHz} from '../../packages/xen-math/index.mjs';
import {centsOf} from './tuning-rail-model.mjs';
import {describeSystem} from './guide-editor.mjs';


// Compare realized onsets only. An off-grid pitch must never acquire a
// degree just because the difference between two notes fits the grid.
export function degreeLookup(root,period,members){
 const epsilon=1e-7;
 const offsets=[...members].sort((a,b)=>a-b);
 if(!offsets.length||offsets.some((v,i)=>v<0||v>=period||i&&v-offsets[i-1]<epsilon))return ()=>null;
 return pitch=>{
  const delta=pitch-root;
  const cycle=Math.floor((delta+epsilon)/period);
  const offset=delta-cycle*period;
  let lo=0,hi=offsets.length;
  while(lo<hi){
   const mid=(lo+hi)>>1;
   if(offsets[mid]<offset-epsilon)lo=mid+1;else hi=mid;
  }
  return lo<offsets.length&&Math.abs(offsets[lo]-offset)<=epsilon?cycle*offsets.length+lo:null;
 };
}

export function melodicIntervals(events,degree=()=>null){
 const notes=[...events].sort((a,b)=>a.start-b.start);
 const pairs=[];
 for(let i=1;i<notes.length;i++){
  const a=notes[i-1],b=notes[i];
  if(a.start+a.duration>b.start+1e-9)return {error:'Notes overlap at '+b.start.toFixed(2)+' s. Select one melodic line.'};
  const from=a.pitchCurve[0].pitch,to=b.pitchCurve[0].pitch;
  const x=degree(from),y=degree(to);
  pairs.push({a,b,from,to,cents:to-from,steps:x===null||y===null?null:y-x});
 }
 return {pairs};
}

const signed=n=>(n>0?'+':'')+n;
const frequency=p=>Number(pitchToHz(p).toFixed(2))+' Hz';
export function installIntervals({snapshot,play,prepare,rendered}){
 const $=id=>document.getElementById(id);
 const toggle=$('intervals'),panel=$('interval-panel'),scope=$('interval-scope'),grid=$('interval-grid');
 const list=$('interval-list'),info=$('interval-info');
 let last=null,voice,timer,token=0,marked=[],active=null;
 function silence(){
  token++;clearTimeout(timer);voice?.release();voice=null;
 }
 function highlight(ids){
  for(const id of marked)rendered.get(id)?.path.classList.remove('interval-note');
  marked=ids;
  for(const id of marked)rendered.get(id)?.path.classList.add('interval-note');
 }
 function reset(){
  if(active)info.textContent=(list.childElementCount+1)+' notes · Click a pair to hear it';
  silence();highlight([]);active?.setAttribute('aria-pressed','false');active=null;
 }
 async function hear(pair,button){
  reset();active=button;active.setAttribute('aria-pressed','true');
  const turn=token;
  highlight([pair.a.id,pair.b.id]);
  info.textContent=frequency(pair.from)+' → '+frequency(pair.to);
  try{
   await prepare();
   if(token!==turn)return;
   voice=play(pair.from,pair.a.id);
   timer=setTimeout(()=>{
    silence();
    try{voice=play(pair.to,pair.b.id);timer=setTimeout(silence,450);}
    catch(e){info.textContent=e.message;}
   },500);
  }catch(e){if(token===turn)info.textContent=e.message;}
 }
 function sync(force=false){
  if(panel.hidden)return;
  const {doc,events,track,selection,targets}=snapshot();
  if(!force&&last&&last.doc===doc&&last.track===track&&last.selection===selection&&last.targets===targets){
   for(const id of marked)rendered.get(id)?.path.classList.add('interval-note');
   return;
  }
  reset();
  const refs=doc.project.context?.collection.references??[];
  const sourceChanged=!last||last.track!==track||last.targets!==targets||last.context!==doc.project.context;
  last={doc,track,selection,targets,context:doc.project.context};
  const options=refs.filter(r=>r.period);
  if(sourceChanged){
   const preferred=track.tuning==='tuning'&&options.some(r=>r.id==='scale')?'scale':track.tuning??targets?.[0]?.referenceId;
   grid.replaceChildren(new Option('Cents only',''));
   for(const r of options)grid.add(new Option((describeSystem(r)?.label??r.id)+' · '+Number((track.rootHz??r.rootHz).toFixed(2))+' Hz',r.id));
   grid.value=options.find(r=>r.id===preferred)?.id??options[0]?.id??'';
  }
  const ref=options.find(r=>r.id===grid.value);
  const degree=ref?degreeLookup(hzToPitch(track.rootHz??ref.rootHz),centsOf(ref.period),ref.members.map(m=>centsOf(m.interval))):undefined;
  const selected=scope.value==='selection';
  scope.options[1].textContent=track.name;
  // Unassigned notes belong to the first track. Index ownership once per analysis.
  const first=!doc.tracks||track.id===doc.tracks[0].id;
  const ids=new Set(first?doc.tracks?.slice(1).flatMap(t=>t.events??[]):track.events);
  const line=events.filter(e=>ids.has(e.id)!==first&&(!selected||selection.has(e.id)));
  list.replaceChildren();
  if(selected&&line.length!==selection.size){info.textContent='Select notes on '+track.name+' only, or choose the whole track.';return;}
  if(line.length<2){info.textContent=selected?'Select at least two notes on '+track.name+'.':'Draw two or more notes on '+track.name+'.';return;}
  const {pairs,error}=melodicIntervals(line,degree);
  if(error){info.textContent=error;return;}
  info.textContent=line.length+' notes · Click a pair to hear it';
  for(const [i,pair] of pairs.entries()){
   const button=document.createElement('button');
   const steps=pair.steps===null?(ref?'Free':''):signed(pair.steps)+(Math.abs(pair.steps)===1?' step':' steps');
   const cents=signed(Number(pair.cents.toFixed(2)))+' ¢';
   const label=document.createElement('strong');
   label.textContent=(i+1)+' → '+(i+2);
   button.append(label,document.createTextNode([steps,cents].filter(Boolean).join(' · ')));
   button.title='Hear onset pitches · '+frequency(pair.from)+' → '+frequency(pair.to);
   button.setAttribute('aria-pressed','false');
   button.onclick=()=>hear(pair,button);list.append(button);
  }
 }
 function close(){
  reset();last=null;panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus({preventScroll:true});
 }
 toggle.onclick=()=>{
  if(!panel.hidden)return close();
  scope.value=snapshot().selection.size>=2?'selection':'track';
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');sync();
 };
 scope.onchange=grid.onchange=()=>sync(true);
 $('interval-close').onclick=close;
 return {sync,reset,silence,close};
}

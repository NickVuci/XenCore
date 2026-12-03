// Single working-copy recovery slot; never silently overwrite an unresolved slot.
export const RECOVERY_KEY='xen-workstation-recovery-v1';
const FORMAT='xen-recovery-v1';
export function createRecovery({storage,encode,decode,onStatus=()=>{},key=RECOVERY_KEY,
  delay=400,setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id),now=()=>Date.now()}){
  let expected=null,pending=false,blocked=false,available=true,timer=null,latest=null;
  function report(state,message){onStatus({state,message});}
  try{expected=storage.getItem(key);pending=expected!==null;}
  catch{available=false;report('unavailable','Recovery storage unavailable. Export files manually.');}
  function cancel(){if(timer!==null){clearTimer(timer);timer=null;}}
  function ensureCurrent(){
    if(storage.getItem(key)!==expected){
      blocked=true;report('conflict','Recovery changed in another tab. Export your work before reloading.');return false;
    }
    return true;
  }
  function flush(){
    cancel();
    if(!available||pending||blocked||!latest)return false;
    try{
      if(!ensureCurrent())return false;
      const raw=JSON.stringify({format:FORMAT,savedAt:now(),dirty:latest.dirty,document:encode(latest.value)});
      storage.setItem(key,raw);expected=raw;latest=null;
      report('saved','Recovery saved locally.');return true;
    }catch{report('error','Recovery write failed (storage quota or permission). Export a file.');return false;}
  }
  function queue(value,dirty){
    latest={value,dirty};cancel();
    if(!available||pending||blocked)return;
    report('pending','Recovery pending…');timer=setTimer(flush,delay);
  }
  function read(){
    if(!pending) return null;
    if(!ensureCurrent())throw Error('Recovery changed in another tab.');
    const data=JSON.parse(expected);
    if(data?.format!==FORMAT||typeof data.document!=='string'||typeof data.dirty!=='boolean'||
        !Number.isFinite(data.savedAt))throw Error('Invalid recovery record.');
    return {value:decode(data.document),dirty:data.dirty,savedAt:data.savedAt};
  }
  // Called only after the user has explicitly restored or discarded the slot.
  function resolve(){
    if(!available||blocked||!ensureCurrent())return false;
    pending=false;cancel();return true;
  }
  function discard(){
    if(!resolve())return false;
    try{storage.removeItem(key);expected=null;report('empty','Recovery discarded.');return true;}
    catch{pending=true;report('error','Unable to discard recovery. Export a file.');return false;}
  }
  function externalChange(){
    if(!available)return;
    try{ensureCurrent();}catch{blocked=true;report('error','Recovery storage unavailable. Export a file.');}
    if(blocked)cancel();
  }
  if(pending)report('restore','Previous working copy available. Restore or discard it.');
  return {queue,flush,read,resolve,discard,externalChange,
    hasPending:()=>pending,dispose:cancel};
}

// B.01.8a: reusable seconds-based transport; no DOM, canvas or tuning policy.
import {toAudioEvents,projectDuration} from '../xen-music/index.mjs';
export {metronomeAudioEvents,collectionMetronomeAudioEvents} from './metronome.mjs';
import {metronomeAudioEvents,collectionMetronomeAudioEvents} from './metronome.mjs';
export const MAX_STANDALONE_METRONOME_SECONDS=3600;
let sequence=0;
const finite=(n,label,min=0)=>{if(!Number.isFinite(n)||n<min)throw new RangeError(label);return n;};

export function createXenTransport({
  audio, getLoop=()=>false, getMetronome=()=>null, groupId='transport-'+(++sequence), lookaheadSeconds=.25, pumpMilliseconds=25,
  leadSeconds=.05, maxBatch=256, setTimer=(fn,ms)=>setTimeout(fn,ms),
  clearTimer=id=>clearTimeout(id), prepareRun=null, getMediaEnd=()=>0, startMedia=null, onChange=()=>{}, onNotice=()=>{}
}={}){
  if(!audio)throw new TypeError('An audio engine is required.');
  finite(lookaheadSeconds,'Invalid lookahead',.001);
  finite(pumpMilliseconds,'Invalid pump interval',1);
  finite(leadSeconds,'Invalid scheduling lead');
  if(pumpMilliseconds/1000>=lookaheadSeconds||leadSeconds>=lookaheadSeconds||
      !Number.isSafeInteger(maxBatch)||maxBatch<1||maxBatch>4096)
    throw new RangeError('Invalid scheduling configuration.');
  let state='idle', position=0, anchor=0, from=0, end=0, revision=0, timer=null;
  let events=[], next=0, groupRevision=0, clockRevision=0, disposed=false;
  let run=null, looping=false, repeat=[], cycle=0, elapsed=0, media=false;
  const playingMedia=[];
  function queueMedia(at,offset){
    if(!media)return;
    const stop=startMedia(at+(run?.latencySeconds??0),offset);
    if(stop)playingMedia.push({stop,until:at+(run?.latencySeconds??0)+end-offset});
  }
  let stats={scheduled:0,late:0,missed:0,peakBatch:0};
  function currentPosition(){
    if(state==='playing'){
      const audible=audio.audibleTime();
      if(audible!==null&&Number.isFinite(audible)){
        elapsed=Math.max(elapsed,audible-anchor-(run?.latencySeconds??0));
        position=looping?(from+elapsed)%end:Math.min(end,from+elapsed);
      }
    }
    return position;
  }
  const snapshot=()=>({state,position:currentPosition(),duration:end,
    statistics:{...stats},remaining:events.length-next});
  function notify(reason,error){onChange({...snapshot(),reason,error});}
  function clear(){if(timer!==null){clearTimer(timer);timer=null;}}
  function releaseRun(fade){
    for(const item of playingMedia.splice(0))item.stop();
    repeat=[];media=false;
    const previous=run;run=null;previous?.dispose?.({fade});
  }
  function cancel(){
    revision++;clear();audio.cancelGroup(groupId);releaseRun(true);events=[];next=0;
  }
  function halt(reason='paused',error,at){
    currentPosition();cancel();
    if(at!==undefined)position=at;
    state='paused';notify(reason,error);
  }
  function pump(request){
    timer=null;
    if(request!==revision||state!=='playing')return;
    try{
      const info=audio.getStatus();
      if(info.state!=='running'||info.clockRevision!==clockRevision){
        halt('interrupted');return;
      }
      if(audio.groupRevision(groupId)!==groupRevision){halt('cancelled');return;}
      const now=audio.currentTime(),limit=now+lookaheadSeconds;
      if(!Number.isFinite(now))throw Error('Audio clock unavailable.');
      const batch=[];
      // Schedule across seams inside the same bounded lookahead window. Derive
      // every pass from the original audio clock so timer jitter never accumulates.
      while(playingMedia.length&&playingMedia[0].until<=now)playingMedia.shift().stop();
      let passes=0;
      while(true){
        if(next===events.length){
          if(!looping||anchor+(cycle+1)*end-from>limit)break;
          if(++passes>maxBatch){halt('capacity',Error('Loop too short for the scheduling window.'));return;}
          cycle++;events=repeat;next=0;
          queueMedia(anchor+cycle*end-from,0);
          continue;
        }
        const base=cycle?anchor+cycle*end-from:anchor;
        const e=events[next],onset=base+e.onsetAudioSeconds,release=base+e.releaseAudioSeconds;
        if(onset>limit)break;
        if(release<=now){
          stats.missed++;
          // Replay from the missed note rather than quietly losing short notes.
          halt('underrun',Error('Playback paused: scheduler missed a note. Press Play to retry.'),(cycle?0:from)+e.onsetAudioSeconds);
          return;
        }
        if(batch.length>=maxBatch){
          halt('capacity',Error('Playback paused: too many notes in the scheduling window.'),(cycle?0:from)+e.onsetAudioSeconds);
          return;
        }
        if(onset<now)stats.late++;
        batch.push({...e,onsetAudioSeconds:onset,releaseAudioSeconds:release});next++;
      }
      if(batch.length){
        const options={groupId,revision:groupRevision};
        const tokens=run?run.schedule(batch,options):audio.scheduleFrequencyVoices(batch,options);
        if(tokens.length!==batch.length)throw Error('Audio scheduler could not allocate every requested voice.');
        stats.scheduled+=tokens.length;stats.peakBatch=Math.max(stats.peakBatch,batch.length);
        if(batch.some(e=>e.onsetAudioSeconds<now))onNotice({reason:'late',statistics:{...stats}});
      }
      const reachedEnd=currentPosition()>=end;
      const tailEnd=run ? audio.audibleTime()>=anchor+end-from+run.latencySeconds+run.tailSeconds : true;
      if(!looping&&reachedEnd&&tailEnd&&next===events.length){
        releaseRun(false);state='finished';events=[];next=0;notify('finished');return;
      }
      timer=setTimer(()=>pump(request),pumpMilliseconds);
    }catch(error){halt('error',error);}
  }
  function standaloneEnd(metro){
    if(metro?.standaloneEndSeconds===undefined)return null;
    const value=metro.standaloneEndSeconds;
    if(!Number.isFinite(value)||value<=0||value>MAX_STANDALONE_METRONOME_SECONDS)
      throw new RangeError('Click-only duration must be greater than zero and at most 3600 seconds.');
    return value;
  }
  async function play(project){
    if(disposed)throw Error('Transport is disposed.');
    if(state==='playing'||state==='starting')return false;
    cancel();
    stats={scheduled:0,late:0,missed:0,peakBatch:0};
    // Resume directly from a user gesture, before heavy conversion.
    const request=revision;state='starting';notify('starting');
    let preparingRun=false;
    try{
      await audio.prepare({retryResume:true});
      if(request!==revision)return false;
      const metro=getMetronome(),standalone=standaloneEnd(metro);
      const all=standalone===null?toAudioEvents(project):[];
      end=standalone??all.reduce((max,e)=>Math.max(max,e.releaseAudioSeconds),
        finite(getMediaEnd(),'Invalid media duration'));
      if(!end){state='idle';notify('empty');return false;}
      if(position>=end)position=0;
      from=position;
      looping=!!getLoop();cycle=0;elapsed=0;
      if(looping&&end<.01)throw new RangeError('Loop duration must be at least 10 ms.');
      // Convert once per run before establishing the audio anchor. No nodes are
      // allocated for distant future events; the adapter clips seeked curves.
      events=from===0||standalone!==null?all:toAudioEvents(project,{fromSeconds:from});
      if(standalone===null&&prepareRun){
        preparingRun=true;
        const prepared=await prepareRun(events,{project,fromSeconds:from,musicalEnd:end,
          repeatEvents:looping&&from>0?all:null,
          isCurrent:()=>request===revision});
        if(request!==revision){prepared?.dispose?.({fade:false});return false;}
        run=prepared;
        if(run)events=run.events;
        preparingRun=false;
      }
      repeat=looping?(from===0?events:(run?.repeatEvents??all)):[];
      if(metro){
        let prefix='metronome:';
        while(all.some(e=>e.voiceId.startsWith(prefix)))prefix='_'+prefix;
        if(metro.grid&&metro.collection)throw new RangeError('Choose a single grid or collection metronome.');
        const withClicks=(notes,offset)=>{
          const options={...metro.options,voicePrefix:prefix};
          const clicks=metro.collection?collectionMetronomeAudioEvents(metro.collection,metro.tempoMap,offset,end,options):metronomeAudioEvents(metro.grid,metro.tempoMap,offset,end,options);
          if(standalone!==null&&!clicks.length&&!looping)throw new RangeError('No eligible clicks in the remaining click-only interval.');
          return [...notes,...clicks].sort((a,b)=>a.onsetAudioSeconds-b.onsetAudioSeconds||(a.voiceId<b.voiceId?-1:a.voiceId>b.voiceId?1:0));
        };
        events=withClicks(events,from);
        if(looping)repeat=from===0?events:withClicks(repeat,0);
        if(standalone!==null&&looping&&!repeat.length)throw new RangeError('No eligible clicks in the loop.');
      }
      next=0;
      const info=audio.getStatus();
      if(info.state!=='running')throw Error('Audio context is not running.');
      clockRevision=info.clockRevision;
      groupRevision=audio.groupRevision(groupId);
      anchor=audio.currentTime()+leadSeconds;
      // External audio uses the same start, seek offset and mixer latency as notes.
      media=standalone===null&&!!startMedia;
      queueMedia(anchor,from);
      state='playing';notify('playing');pump(request);
      return state==='playing'||state==='finished';
    }catch(error){
      if(request===revision){
        if(preparingRun){cancel();state='idle';notify('error',error);}
        else halt('error',error);
      }
      return false;
    }
  }
  function pause(){if(!disposed)halt('paused');}
  function stop(){if(!disposed){cancel();position=0;state='idle';notify('stopped');}}
  function seek(seconds,project){
    if(disposed)throw Error('Transport is disposed.');
    finite(seconds,'Invalid seek position');
    const resume=state==='playing'||state==='starting';
    const oldEnd=state==='starting'?(standaloneEnd(getMetronome())??Math.max(projectDuration(project),getMediaEnd())):end;
    cancel();position=seconds;state='paused';notify('seek');
    // While preparing, the duration is not yet known: play will validate it.
    if(resume&&seconds<oldEnd)return play(project);
    return Promise.resolve(false);
  }
  function dispose(){if(disposed)return;cancel();disposed=true;state='disposed';notify('disposed');}
  return {play,pause,stop,seek,dispose,snapshot,currentPosition};
}

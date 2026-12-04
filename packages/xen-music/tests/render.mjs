import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
const playwright=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href):await import('playwright');
const bundled=await build({stdin:{contents:`
export * from './index.mjs';
export {hzToPitch} from '../../public/xen-tune-core.browser.js';
export {createTempoMap,createReferenceGrid,createPulseReferenceCollection,projectBeat} from '../xen-rhythm/index.mjs';
export {metronomeAudioEvents,collectionMetronomeAudioEvents} from '../xen-transport/index.mjs';
export {createXenAudioEngine} from '../xen-audio/index.mjs';
`,resolveDir:process.cwd(),sourcefile:'integration-entry.js'},bundle:true,format:'esm',platform:'browser',write:false});
const url='data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64');
const browser=await playwright.chromium.launch({headless:true});
try {
  const page=await browser.newPage();
  const metrics=await page.evaluate(async url=>{
    const {createNote,createEvent,createProject,serializeProject,deserializeProject,toAudioEvents,
      hzToPitch,createXenAudioEngine,createTempoMap,createBeatEvent,createAnchoredProject,
      serializeAnchoredProject,deserializeAnchoredProject,toAnchoredAudioEvents,createReferenceGrid,createPulseReferenceCollection,projectBeat,metronomeAudioEvents,collectionMetronomeAudioEvents}=await import(url);
    const sr=48000;
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    async function render(project,fromSeconds){
      const c=new OfflineAudioContext(1,2*sr,sr);
      const audio=createXenAudioEngine({createContext:()=>({state:'running',currentTime:0,sampleRate:sr,
        destination:c.destination,createGain:c.createGain.bind(c),createOscillator:c.createOscillator.bind(c),
        createWaveShaper:c.createWaveShaper.bind(c)})});
      await audio.prepare();
      const events=project.format==='xen-music-v2'?
        toAnchoredAudioEvents(deserializeAnchoredProject(serializeAnchoredProject(project)),{audioStartSeconds:.1,fromSeconds,warp:{maxErrorCents:.05}}):
        toAudioEvents(deserializeProject(serializeProject(project)),{audioStartSeconds:.1,fromSeconds});
      const tokens=audio.scheduleFrequencyVoices(events,{groupId:'transport'});
      check(tokens.length===events.length,'voice count');
      return (await c.startRendering()).getChannelData(0);
    }
    const g=createEvent({id:'glide',start:0,duration:2,amplitude:.2,pitchCurve:[
      {offsetSeconds:0,pitch:hzToPitch(220)},{offsetSeconds:2,pitch:hzToPitch(880)}]});
    const a=await render(createProject([g]),1);
    const z=[];
    for(let i=Math.ceil(.15*sr);i<Math.floor(.95*sr);i++)
      if(a[i-1]<=0&&a[i]>0)z.push((i-1-a[i-1]/(a[i]-a[i-1]))/sr);
    let worst=0;const k=Math.log(2);
    for(let i=1;i<z.length;i++){
      const x=z[i-1],y=z[i],expected=440*(Math.exp(k*(y-.1))-Math.exp(k*(x-.1)))/(k*(y-x));
      worst=Math.max(worst,Math.abs(1200*Math.log2(1/(y-x)/expected)));
    }
    check(z.length>200&&worst<2,'seeked glide tracking: '+worst);
    check(a.slice(Math.ceil(1.2*sr)).every(x=>x===0),'glide tail');
    const notes=[330,550].map(hz=>createNote({id:String(hz),start:0,duration:1,pitch:hzToPitch(hz),amplitude:.15}));
    const b=await render(createProject(notes),0);
    function magnitude(hz){
      let re=0,im=0;
      for(let i=.2*sr;i<.8*sr;i++){const phase=2*Math.PI*hz*i/sr;re+=b[i]*Math.cos(phase);im+=b[i]*Math.sin(phase);}
      return 2*Math.hypot(re,im)/(.6*sr);
    }
    const m330=magnitude(330),m550=magnitude(550);
    check(m330>.1&&m550>.1,'missing overlapping notes');
    check(b.slice(Math.ceil(1.2*sr)).every(x=>x===0),'polyphonic tail');
    // Render a beat-anchored octave glide across a nonlinear 60 -> 120 BPM
    // ramp, seeking into the glide. Oracle is independent analytic inversion:
    // t=2 ln(1+b/2), hence b=2 expm1(t/2), f=220*2^(b/2).
    const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:2,bpm:120,interpolation:'step'}]});
    const warped=createAnchoredProject({tempoMap:map,events:[createBeatEvent({
      anchor:'beats',id:'warped',startBeat:0,durationBeats:2,amplitude:.2,
      pitchCurve:[{offsetBeats:0,pitch:hzToPitch(220)},{offsetBeats:2,pitch:hzToPitch(440)}]
    })]});
    const pcm=await render(warped,.2),crossings=[];
    for(let i=Math.ceil(.15*sr);i<Math.floor(1.2*sr);i++)
      if(pcm[i-1]<=0&&pcm[i]>0)crossings.push((i-1-pcm[i-1]/(pcm[i]-pcm[i-1]))/sr);
    const expectedHz=t=>220*2**Math.expm1((t-.1+.2)/2);
    let warpWorst=0;
    for(let i=1;i<crossings.length;i++){
      const x=crossings[i-1],y=crossings[i],average=(expectedHz(x)+4*expectedHz((x+y)/2)+expectedHz(y))/6;
      warpWorst=Math.max(warpWorst,Math.abs(1200*Math.log2(1/(y-x)/average)));
    }
    check(crossings.length>200&&warpWorst<.5,'warped beat glide tracking: '+warpWorst);
    check(pcm.slice(Math.ceil(1.5*sr)).every(x=>x===0),'warped glide tail');
    // Real PCM click under a nonlinear tempo map, after a seek. Verify the
    // onset against an independent analytic integral, and the same beat's
    // musical adapter onset. No click before the seek or at project end.
    const clickGrid=createReferenceGrid({period:2,levels:[{id:'custom-pulse',role:'pulse',steps:[1,1]}]});
    const clickFrom=.2,clickEnd=projectBeat(map,2).seconds,clickAnchor=.1;
    const clicks=metronomeAudioEvents(clickGrid,map,clickFrom,clickEnd);
    check(clicks.length===1,'metronome seek/end boundary');
    const expectedClick=clickAnchor+2*Math.log(1.5)-clickFrom;
    const beatNote=createAnchoredProject({tempoMap:map,events:[createBeatEvent({anchor:'beats',id:'aligned',startBeat:1,durationBeats:'1/2',amplitude:.1,pitchCurve:[{offsetBeats:0,pitch:hzToPitch(330)}]})]});
    const noteOn=toAnchoredAudioEvents(beatNote,{audioStartSeconds:clickAnchor,fromSeconds:clickFrom})[0].onsetAudioSeconds;
    check(Math.abs(noteOn-(clickAnchor+clicks[0].onsetAudioSeconds))<1e-10,'click/music alignment');
    const cc=new OfflineAudioContext(1,2*sr,sr);
    const ca=createXenAudioEngine({createContext:()=>({state:'running',currentTime:0,sampleRate:sr,destination:cc.destination,createGain:cc.createGain.bind(cc),createOscillator:cc.createOscillator.bind(cc),createWaveShaper:cc.createWaveShaper.bind(cc)})});
    await ca.prepare();
    const ct=ca.scheduleFrequencyVoices(clicks.map(e=>({...e,onsetAudioSeconds:e.onsetAudioSeconds+clickAnchor,releaseAudioSeconds:e.releaseAudioSeconds+clickAnchor})),{groupId:'transport'});
    check(ct.length===1,'click voice count');
    const cp=(await cc.startRendering()).getChannelData(0);
    const first=cp.findIndex(x=>Math.abs(x)>1e-7),clickErrorSamples=Math.abs(first-expectedClick*sr);
    check(first>=0&&clickErrorSamples<=3,'native metronome onset error in samples: '+clickErrorSamples);
    check(cp.slice(Math.ceil((expectedClick+.15)*sr)).every(x=>x===0),'metronome silent tail');
    // Concurrent native PCM, independent analytic onset oracle, both policies.
    const multi=createPulseReferenceCollection({period:2,streams:[{id:'A',count:2},{id:'B',count:4}]});
    const streams=[{id:'low',selection:[{gridId:'A',levelId:'pulse'}],frequencyHz:440},{id:'high',selection:[{gridId:'B',levelId:'pulse'}],frequencyHz:1600}];
    async function renderClicks(events){
      const ctx=new OfflineAudioContext(1,2*sr,sr);
      const engine=createXenAudioEngine({createContext:()=>({state:'running',currentTime:0,sampleRate:sr,destination:ctx.destination,createGain:ctx.createGain.bind(ctx),createOscillator:ctx.createOscillator.bind(ctx),createWaveShaper:ctx.createWaveShaper.bind(ctx)})});
      await engine.prepare();
      const tokens=engine.scheduleFrequencyVoices(events.map(e=>({...e,onsetAudioSeconds:e.onsetAudioSeconds+clickAnchor,releaseAudioSeconds:e.releaseAudioSeconds+clickAnchor})),{groupId:'transport'});
      check(tokens.length===events.length,'concurrent click voice count');
      return (await ctx.startRendering()).getChannelData(0);
    }
    const separate=collectionMetronomeAudioEvents(multi,map,clickFrom,clickEnd,{streams,coincidence:'separate'});
    const merged=collectionMetronomeAudioEvents(multi,map,clickFrom,clickEnd,{streams,coincidence:'merge'});
    check(separate.length===4&&merged.length===3,'concurrent coincidence policy counts');
    const expectedOnsets=[.5,1,1.5].map(b=>clickAnchor+2*Math.log1p(b/2)-clickFrom);
    const separatePCM=await renderClicks(separate),mergedPCM=await renderClicks(merged);
    let multiClickErrorSamples=0;
    for(const signal of [separatePCM,mergedPCM]){
      let prior=0;
      for(const onset of expectedOnsets){
        const expected=onset*sr,lo=Math.floor(expected)-8,hi=Math.ceil(expected)+8;
        check(signal.slice(prior,lo).every(x=>x===0),'concurrent silence before click');
        const hit=signal.slice(lo,hi).findIndex(x=>Math.abs(x)>1e-7);
        check(hit>=0,'missing native concurrent onset');
        multiClickErrorSamples=Math.max(multiClickErrorSamples,Math.abs(lo+hit-expected));
        // Existing audio engine fades for 60 ms AFTER the 35 ms scheduled
        // click duration. Silence is required after that natural envelope.
        prior=Math.ceil((onset+.035+.060+.005)*sr);
      }
      check(signal.slice(prior).every(x=>x===0),'concurrent silent tail');
    }
    check(multiClickErrorSamples<=3,'concurrent onset error '+multiClickErrorSamples);
    function component(signal,hz){
      let re=0,im=0;const start=Math.ceil((expectedOnsets[1]+.01)*sr),end=Math.floor((expectedOnsets[1]+.03)*sr);
      for(let i=start;i<end;i++){const p=2*Math.PI*hz*i/sr;re+=signal[i]*Math.cos(p);im+=signal[i]*Math.sin(p);}
      return 2*Math.hypot(re,im)/(end-start);
    }
    const separateHigh=component(separatePCM,1600),mergedHigh=component(mergedPCM,1600),separateLow=component(separatePCM,440);
    check(separateHigh>.003&&separateLow>.003&&separateHigh>4*mergedHigh,'concurrent timbres / merged winner');
    const multiMusicOnsetDifferenceSeconds=Math.abs(noteOn-(clickAnchor+separate.find(e=>e.voiceId.endsWith(':1/1')).onsetAudioSeconds));
    check(multiMusicOnsetDifferenceSeconds<1e-10,'concurrent music onset alignment');
    return {multiClickErrorSamples,multiMusicOnsetDifferenceSeconds,separateHigh,mergedHigh,separateLow,clickErrorSamples,clickMusicOnsetDifferenceSeconds:Math.abs(noteOn-(clickAnchor+clicks[0].onsetAudioSeconds)),sampleRate:sr,seekedGlideCycles:z.length-1,maxCurveErrorCents:worst,polyphony330:m330,polyphony550:m550,warpedGlideCycles:crossings.length-1,maxWarpedCurveErrorCents:warpWorst};
  },url);
  console.log('Model-to-PCM integration passed:',JSON.stringify(metrics));
}finally{await browser.close();}

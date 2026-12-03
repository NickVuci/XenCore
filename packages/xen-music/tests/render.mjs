import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
const playwright=process.env.PLAYWRIGHT_MODULE?await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href):await import('playwright');
const bundled=await build({stdin:{contents:`
export * from './index.mjs';
export {hzToPitch} from '../../public/xen-tune-core.browser.js';
export {createXenAudioEngine} from '../xen-audio/index.mjs';
`,resolveDir:process.cwd(),sourcefile:'integration-entry.js'},bundle:true,format:'esm',platform:'browser',write:false});
const url='data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64');
const browser=await playwright.chromium.launch({headless:true});
try {
  const page=await browser.newPage();
  const metrics=await page.evaluate(async url=>{
    const {createNote,createEvent,createProject,serializeProject,deserializeProject,toAudioEvents,
      hzToPitch,createXenAudioEngine}=await import(url);
    const sr=48000;
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    async function render(project,fromSeconds){
      const c=new OfflineAudioContext(1,2*sr,sr);
      const audio=createXenAudioEngine({createContext:()=>({state:'running',currentTime:0,sampleRate:sr,
        destination:c.destination,createGain:c.createGain.bind(c),createOscillator:c.createOscillator.bind(c),
        createWaveShaper:c.createWaveShaper.bind(c)})});
      await audio.prepare();
      const restored=deserializeProject(serializeProject(project));
      const events=toAudioEvents(restored,{audioStartSeconds:.1,fromSeconds});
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
    return {sampleRate:sr,seekedGlideCycles:z.length-1,maxCurveErrorCents:worst,polyphony330:m330,polyphony550:m550};
  },url);
  console.log('Model-to-PCM integration passed:',JSON.stringify(metrics));
}finally{await browser.close();}

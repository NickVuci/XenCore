import test from 'node:test';
import assert from 'node:assert/strict';
import {hzToPitch} from '../../../public/xen-tune-core.browser.js';
import {createXenAudioEngine} from '../../xen-audio/index.mjs';
import {createNote,createEvent,createProject,toAudioEvents,serializeProject,deserializeProject} from '../index.mjs';
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const note=(id,start,duration,hz)=>createNote({id,start,duration,pitch:hzToPitch(hz)});
const curve=()=>createEvent({id:'glide',start:0,duration:2,amplitude:.2,pitchCurve:[
  {offsetSeconds:0,pitch:hzToPitch(220)},{offsetSeconds:1,pitch:hzToPitch(440)},
  {offsetSeconds:2,pitch:hzToPitch(880)}]});
test('adapter uses absolute Hz and seconds; deterministic simultaneous ordering',()=>{
  const p=createProject([note('z',.5,1,317.25),note('a',.5,.25,440.17),curve()]);
  const a=toAudioEvents(p,{audioStartSeconds:10});
  assert.deepEqual(a.map(x=>x.voiceId),['glide','a','z']);
  close(a[1].frequencyHz,440.17);close(a[2].frequencyHz,317.25);
  assert.equal(a[1].onsetAudioSeconds,10.5);assert.equal(a[1].releaseAudioSeconds,10.75);
  assert.equal(a[0].gain,.2);assert.deepEqual(a[0].pitchCurve.map(x=>x.offsetSeconds),[0,1,2]);
  close(a[0].pitchCurve[2].hz,880);
});
test('seek omits ended events and clips active curves without restarting pitch',()=>{
  const p=createProject([curve(),note('old',0,.25,300),note('future',1.5,.25,550)]);
  const a=toAudioEvents(p,{audioStartSeconds:10,fromSeconds:.5});
  assert.deepEqual(a.map(x=>x.voiceId),['glide','future']);
  assert.equal(a[0].onsetAudioSeconds,10);assert.equal(a[0].releaseAudioSeconds,11.5);
  close(a[0].pitchCurve[0].hz,220*Math.sqrt(2));
  assert.deepEqual(a[0].pitchCurve.map(x=>x.offsetSeconds),[0,.5,1.5]);
  assert.equal(a[1].onsetAudioSeconds,11);
  assert.deepEqual(toAudioEvents(p,{fromSeconds:2}),[]);
  assert.deepEqual(toAudioEvents(createProject()),[]);
});
test('one-point curve and seek into final hold produce a constant frequency',()=>{
  const e=createEvent({id:'hold',start:0,duration:3,amplitude:0,pitchCurve:[
    {offsetSeconds:0,pitch:hzToPitch(220)},{offsetSeconds:1,pitch:hzToPitch(330)}]});
  const a=toAudioEvents(createProject([e]),{fromSeconds:2})[0];
  close(a.frequencyHz,330);assert.equal(a.pitchCurve,undefined);assert.equal(a.gain,0);
});
test('mathematical pitches outside the audio range fail explicitly only at conversion',()=>{
  for(const hz of [1,20000]){
    const p=createProject([note('x',0,1,hz)]);
    assert.deepEqual(deserializeProject(serializeProject(p)),p);
    assert.throws(()=>toAudioEvents(p),/frequency bounds/);
  }
  const a=toAudioEvents(createProject([note('a',0,1,15),note('b',0,1,16000)]));
  assert.equal(a[0].frequencyHz,15);assert.equal(a[1].frequencyHz,16000);
  for(const options of [{fromSeconds:-1},{audioStartSeconds:Infinity},{audioStartSeconds:1e30}])
    assert.throws(()=>toAudioEvents(createProject([note('a',0,1,220)]),options));
});
test('actual Xen Audio accepts serialized project events, curves, polyphony and cancellation',async()=>{
  const oscillators=[];
  const param=()=>({value:0,events:[],setValueAtTime(...a){this.events.push(['set',...a]);},
    linearRampToValueAtTime(...a){this.events.push(['linear',...a]);},
    exponentialRampToValueAtTime(...a){this.events.push(['exp',...a]);},
    setValueCurveAtTime(){},cancelScheduledValues(){}});
  const ctx={state:'running',sampleRate:48000,currentTime:10,destination:{},
    createGain(){return {gain:param(),connect(){},disconnect(){}};},
    createWaveShaper(){return {connect(){}};},
    createOscillator(){const o={frequency:param(),starts:[],stops:[],connect(){},disconnect(){},
      start(t){this.starts.push(t);},stop(t){this.stops.push(t);}};oscillators.push(o);return o;}};
  const audio=createXenAudioEngine({createContext:()=>ctx});
  await audio.prepare();
  const p=deserializeProject(serializeProject(createProject([curve(),note('other',.5,1,550)])));
  const events=toAudioEvents(p,{audioStartSeconds:10.1,fromSeconds:.5});
  const tokens=audio.scheduleFrequencyVoices(events,{groupId:'transport',revision:audio.groupRevision('transport')});
  assert.equal(tokens.length,2);assert.equal(oscillators.length,2);
  const g=oscillators[0];close(g.frequency.value,220*Math.sqrt(2));
  assert.equal(g.frequency.events[1][0],'exp');close(g.frequency.events[1][1],440);
  close(g.frequency.events[1][2],10.6);
  close(oscillators[1].frequency.value,550);
  audio.cancelGroup('transport');
  assert.ok(oscillators.every(o=>o.stops.at(-1)===10));
  assert.deepEqual(audio.scheduleFrequencyVoices(events,{groupId:'transport',revision:0}),[]);
});

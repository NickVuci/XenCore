import test from 'node:test';
import assert from 'node:assert/strict';
import {createXenTransport} from '../index.mjs';
import {createNote,createEvent,createProject} from '../../xen-music/index.mjs';
import {hzToPitch} from '../../../public/xen-tune-core.browser.js';
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
const note=(id,start,duration=.1,hz=317.25)=>createNote({id,start,duration,pitch:hzToPitch(hz)});
const curve=()=>createEvent({id:'curve',start:0,duration:4,amplitude:.14,pitchCurve:[
  {offsetSeconds:0,pitch:hzToPitch(220)},{offsetSeconds:4,pitch:hzToPitch(880)}]});
function fixture(extra={}){
  let now=10,lag=0,state='running',clockRevision=1,rev=0,seq=0;
  const timers=new Map(),scheduled=[],changes=[],notices=[];
  let prepare=()=>Promise.resolve();
  const audio={prepare:()=>prepare(),currentTime:()=>now,audibleTime:()=>state==='running'?now-lag:null,
    getStatus:()=>({state,clockRevision}),groupRevision:()=>rev,cancelGroup:()=>{rev++;},
    scheduleFrequencyVoices(list,options){
      assert.equal(options.revision,rev);
      scheduled.push(...list.map(e=>({...e,revision:rev,submittedAt:now})));
      return list.map(e=>({voiceId:e.voiceId,cancel(){}}));
    }};
  const transport=createXenTransport({audio,setTimer:fn=>{timers.set(++seq,fn);return seq;},
    clearTimer:id=>timers.delete(id),onChange:e=>changes.push(e),onNotice:e=>notices.push(e),...extra});
  return {audio,transport,scheduled,timers,changes,notices,
    setLag:v=>{lag=v;},setNow:v=>{now=v;},
    setState:v=>{state=v;},bumpClock:()=>{clockRevision++;},
    setPrepare:fn=>{prepare=fn;},
    advance(seconds){now+=seconds;const callbacks=[...timers.values()];timers.clear();callbacks.forEach(fn=>fn());}};
}
test('lookahead is bounded, no distant future voice allocation, polyphony and exact scheduling',async()=>{
  const f=fixture(),p=createProject([note('a',0,1),note('b',.1,1,440),note('c',5,1)]);
  assert.equal(await f.transport.play(p),true);
  assert.deepEqual(f.scheduled.map(e=>e.voiceId),['a','b']);
  close(f.scheduled[0].onsetAudioSeconds,10.05);close(f.scheduled[1].onsetAudioSeconds,10.15);
  for(let i=0;i<100;i++)f.advance(.05);
  assert.deepEqual(f.scheduled.map(e=>e.voiceId),['a','b','c']);
  close(f.scheduled[2].onsetAudioSeconds,15.05);
  assert.ok(f.scheduled.every(e=>e.onsetAudioSeconds-e.submittedAt<=.250000001));
  for(let i=0;i<30;i++)f.advance(.05);
  assert.equal(f.transport.snapshot().state,'finished');assert.equal(f.timers.size,0);
  close(f.transport.currentPosition(),6);
});
test('audible clock compensates latency, clamps startup, and rejects backwards jitter',async()=>{
  const f=fixture();f.setLag(.25);
  await f.transport.play(createProject([note('a',0,3)]));
  close(f.transport.currentPosition(),0);
  f.advance(.65);close(f.transport.currentPosition(),.35);
  f.setLag(.4);close(f.transport.currentPosition(),.35);
  f.advance(.25);close(f.transport.currentPosition(),.45);
  f.transport.pause();close(f.transport.currentPosition(),.45);
  f.advance(1);close(f.transport.currentPosition(),.45);
  assert.equal(f.timers.size,0);
});
test('seek clips curve and replaces old group, stop clears pending work',async()=>{
  const f=fixture(),p=createProject([curve(),note('later',3,1)]);
  await f.transport.play(p);const rev=f.audio.groupRevision();
  await f.transport.seek(2,p);
  assert.ok(f.audio.groupRevision()>rev);
  const e=f.scheduled.at(-1);assert.equal(e.voiceId,'curve');
  close(e.pitchCurve[0].hz,440);close(e.pitchCurve[1].offsetSeconds,2);
  close(e.onsetAudioSeconds,10.05);close(e.releaseAudioSeconds,12.05);
  await f.transport.seek(4,p);assert.equal(f.transport.snapshot().state,'paused');
  close(f.transport.currentPosition(),4);
  f.transport.stop();close(f.transport.currentPosition(),0);assert.equal(f.timers.size,0);
});
test('stop while preparing and repeated seek invalidate obsolete async work',async()=>{
  const f=fixture(),p=createProject([curve()]);let resolve;
  f.setPrepare(()=>new Promise(r=>{resolve=r;}));
  const first=f.transport.play(p);f.transport.stop();resolve();
  assert.equal(await first,false);assert.equal(f.scheduled.length,0);
  const second=f.transport.play(p),resolveSecond=resolve;
  const third=f.transport.seek(1,p),resolveThird=resolve;
  resolveSecond();resolveThird();
  assert.equal(await second,false);assert.equal(await third,true);
  assert.equal(f.scheduled.length,1);close(f.scheduled[0].pitchCurve[0].hz,220*Math.sqrt(2));
  f.transport.dispose();assert.equal(f.timers.size,0);assert.equal(f.transport.snapshot().state,'disposed');
  await assert.rejects(f.transport.play(p),/disposed/);
});
test('interruption or clock replacement pauses and invalidates the group',async()=>{
  for(const mode of ['suspended','interrupted','closed','replacement']){
    const f=fixture(),p=createProject([note('a',0,4),note('b',2,1)]);
    await f.transport.play(p);f.advance(.5);const rev=f.audio.groupRevision();
    if(mode==='replacement')f.bumpClock();else f.setState(mode);
    f.advance(.05);assert.equal(f.transport.snapshot().state,'paused');
    assert.equal(f.changes.at(-1).reason,'interrupted');assert.ok(f.audio.groupRevision()>rev);
    assert.equal(f.timers.size,0);
    f.setState('running');await f.transport.play(p);
    assert.equal(f.transport.snapshot().state,'playing');
  }
});
test('late held note is scheduled on its original trajectory; fully missed note pauses explicitly',async()=>{
  const f=fixture(),p=createProject([note('a',0,3),note('b',1,2),note('short',4,.05)]);
  await f.transport.play(p);f.advance(1.5);
  assert.equal(f.scheduled.at(-1).voiceId,'b');
  close(f.scheduled.at(-1).onsetAudioSeconds,11.05);
  assert.equal(f.transport.snapshot().statistics.late,1);assert.equal(f.notices.at(-1).reason,'late');
  f.advance(3);assert.equal(f.transport.snapshot().state,'paused');
  assert.equal(f.transport.snapshot().statistics.missed,1);
  assert.equal(f.changes.at(-1).reason,'underrun');close(f.transport.currentPosition(),4);
  assert.equal(f.timers.size,0);
});
test('external group cancellation and capacity failures stop explicitly',async()=>{
  const f=fixture();await f.transport.play(createProject([note('a',0,3)]));
  f.audio.cancelGroup();f.advance(.05);assert.equal(f.changes.at(-1).reason,'cancelled');
  const g=fixture({maxBatch:2});assert.equal(await g.transport.play(createProject([note('a',0),note('b',0),note('c',0)])),false);
  assert.equal(g.scheduled.length,0);assert.equal(g.changes.at(-1).reason,'capacity');
});
test('10,000-event stress workload schedules incrementally without duplicate voices',async()=>{
  const f=fixture(),p=createProject(Array.from({length:10000},(_,i)=>note(String(i),i*.05,.1)));
  await f.transport.play(p);
  assert.ok(f.scheduled.length<=6);
  for(let i=0;i<10005;i++)f.advance(.05);
  assert.equal(f.scheduled.length,10000);assert.equal(new Set(f.scheduled.map(e=>e.voiceId)).size,10000);
  assert.equal(f.transport.snapshot().statistics.missed,0);
  assert.ok(f.transport.snapshot().statistics.peakBatch<=6);
  assert.equal(f.transport.snapshot().state,'finished');
});

test('metronome uses the musical transport anchor and cancellation generation',async()=>{
 const {createReferenceGrid,createConstantTempoMap}=await import('../../xen-rhythm/index.mjs');
 const grid=createReferenceGrid({period:4,levels:[{id:'pulse',role:'pulse',steps:[1,1,1,1]}]});
 const f=fixture({getMetronome:()=>({grid,tempoMap:createConstantTempoMap(120)})}),p=createProject([note('a',0,2)]);
 await f.transport.play(p);const a=f.scheduled.find(e=>e.voiceId==='a'),click=f.scheduled.find(e=>e.voiceId.startsWith('metronome:'));
 close(a.onsetAudioSeconds,click.onsetAudioSeconds);const rev=f.audio.groupRevision();
 await f.transport.seek(.5,p);assert.ok(f.audio.groupRevision()>rev);
 const next=f.scheduled.filter(e=>e.revision===f.audio.groupRevision());
 close(next.find(e=>e.voiceId==='a').onsetAudioSeconds,next.find(e=>e.voiceId.startsWith('metronome:')).onsetAudioSeconds);
 f.transport.stop();assert.equal(f.timers.size,0);
});

test('concurrent clicks and music use one anchor, shared capacity and seek generation',async()=>{
 const {createPulseReferenceCollection,createConstantTempoMap}=await import('../../xen-rhythm/index.mjs');
 const collection=createPulseReferenceCollection({period:2,streams:[{id:'A',count:2},{id:'B',count:4}]}),tempoMap=createConstantTempoMap(120);
 const getMetronome=()=>({collection,tempoMap,options:{coincidence:'separate'}});
 const f=fixture({getMetronome}),p=createProject([note('metronome:collision',0,1)]);
 assert.equal(await f.transport.play(p),true);
 assert.equal(f.scheduled.length,3);assert.equal(new Set(f.scheduled.map(v=>v.voiceId)).size,3);
 assert.ok(f.scheduled.every(v=>Math.abs(v.onsetAudioSeconds-10.05)<1e-9));
 const rev=f.audio.groupRevision();await f.transport.seek(.5,p);
 const next=f.scheduled.filter(v=>v.revision===f.audio.groupRevision());
 assert.ok(f.audio.groupRevision()>rev);assert.equal(next.length,3);assert.ok(next.every(v=>Math.abs(v.onsetAudioSeconds-10.05)<1e-9));
 f.transport.stop();assert.equal(f.timers.size,0);
 const limited=fixture({getMetronome,maxBatch:2});
 assert.equal(await limited.transport.play(p),false);assert.equal(limited.scheduled.length,0);assert.equal(limited.changes.at(-1).reason,'capacity');
});

test('standalone click-only transport has explicit finite extent, no placeholder notes and same clock',async()=>{
 const {createReferenceGrid,createConstantTempoMap}=await import('../../xen-rhythm/index.mjs');
 const grid=createReferenceGrid({period:4,levels:[{id:'pulse',role:'pulse',steps:[1,1,1,1]}]}),tempoMap=createConstantTempoMap(120);
 const f=fixture({getMetronome:()=>({grid,tempoMap,standaloneEndSeconds:1.1})}),p=createProject();
 assert.equal(await f.transport.play(p),true);assert.equal(f.transport.snapshot().duration,1.1);
 assert.equal(f.scheduled.length,1);assert.equal(f.scheduled[0].voiceId,'metronome:0/1');close(f.scheduled[0].onsetAudioSeconds,10.05);
 for(let i=0;i<24;i++)f.advance(.05);
 assert.deepEqual(f.scheduled.map(e=>e.voiceId),['metronome:0/1','metronome:1/1','metronome:2/1']);
 assert.equal(f.transport.snapshot().state,'finished');assert.equal(f.timers.size,0);close(f.transport.currentPosition(),1.1);
 assert.equal(p.events.length,0);assert.equal(await f.transport.play(p),true);close(f.transport.currentPosition(),0);
 f.transport.stop();
});
test('click-only ignores existing notes, seeks and cancels preparation; bad extent/empty target reject',async()=>{
 const {createPulseReferenceCollection,createConstantTempoMap}=await import('../../xen-rhythm/index.mjs');
 const collection=createPulseReferenceCollection({period:1,streams:[{id:'a',count:2},{id:'b',count:3}]}),tempoMap=createConstantTempoMap(120);
 let options={coincidence:'separate'},end=2;
 const f=fixture({getMetronome:()=>({collection,tempoMap,standaloneEndSeconds:end,options})}),p=createProject([note('music',0,4)]);
 await f.transport.play(p);assert.ok(f.scheduled.length>=2);assert.ok(f.scheduled.every(e=>e.voiceId.startsWith('metronome:')));
 const rev=f.audio.groupRevision();await f.transport.seek(.5,p);assert.ok(f.audio.groupRevision()>rev);
 assert.ok(f.scheduled.filter(e=>e.revision===f.audio.groupRevision()).every(e=>e.voiceId.startsWith('metronome:')));
 f.transport.pause();assert.equal(f.timers.size,0);f.transport.stop();
 let resolve;f.setPrepare(()=>new Promise(r=>resolve=r));const first=f.transport.play(p),r1=resolve,second=f.transport.seek(.5,p),r2=resolve;
 r1();r2();assert.equal(await first,false);assert.equal(await second,true);f.transport.stop();f.setPrepare(()=>Promise.resolve());
 end=3601;assert.equal(await f.transport.play(p),false);assert.match(f.changes.at(-1).error.message,/3600/);
 end=2;options={streams:[]};assert.equal(await f.transport.play(p),false);assert.match(f.changes.at(-1).error.message,/eligible clicks/);
});

test('external recordings share the clock and can play without synthesized notes',async()=>{
  const starts=[],stops=[];
  const f=fixture({getMediaEnd:()=>4,startMedia:(at,from)=>{
    starts.push([at,from]);return ()=>stops.push(true);
  }}),p=createProject();
  await f.transport.play(p);
  assert.equal(f.transport.snapshot().duration,4);
  assert.deepEqual(starts,[[10.05,0]]);
  f.advance(.55);
  close(f.transport.currentPosition(),.5);
  await f.transport.seek(3,p);
  assert.equal(stops.length,1);
  close(starts[1][0],10.6);close(starts[1][1],3);
  f.advance(1.1);
  assert.equal(f.transport.snapshot().state,'finished');
  assert.equal(stops.length,2);
  f.transport.stop();assert.equal(stops.length,2);
});

test('loop wraps on the audible clock and schedules each pass once, including across a seek',async()=>{
 const f=fixture({getLoop:()=>true}),p=createProject([note('first',0,.1),note('second',.1,.1)]);
 f.setLag(.08);
 await f.transport.seek(.15,p);
 await f.transport.play(p);
 assert.deepEqual(f.scheduled.map(e=>e.voiceId),['second','first','second']);
 close(f.scheduled[0].onsetAudioSeconds,10.05);
 close(f.scheduled[1].onsetAudioSeconds,10.10);
 f.advance(.16);close(f.transport.currentPosition(),.18);
 f.advance(.04);close(f.transport.currentPosition(),.02);
 for(let i=0;i<80;i++)f.advance(.025);
 for(const [i,e] of f.scheduled.entries()){
  if(i)close(e.onsetAudioSeconds,10+i*.1);
  assert.ok(e.onsetAudioSeconds-e.submittedAt<=.25000001);
 }
 assert.equal(f.transport.snapshot().state,'playing');
 f.transport.pause();
 const count=f.scheduled.length;
 f.advance(.5);assert.equal(f.scheduled.length,count);
 f.transport.stop();close(f.transport.currentPosition(),0);
});
test('looping audio-only takes are queued ahead and cancelled on stop',async()=>{
 const starts=[],stops=[];
 const f=fixture({getLoop:()=>true,getMediaEnd:()=>.4,startMedia:(at,offset)=>{
  starts.push(at);assert.equal(offset,0);return ()=>stops.push(at);
 }});
 await f.transport.play(createProject([]));
 for(let i=0;i<20;i++)f.advance(.05);
 assert.equal(starts.length,4);
 starts.forEach((at,i)=>close(at,10.05+.4*i));
 f.transport.stop();assert.deepEqual(stops,starts);
});

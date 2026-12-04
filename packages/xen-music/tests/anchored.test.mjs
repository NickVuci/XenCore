import test from 'node:test';
import assert from 'node:assert/strict';
import {createEvent,createNote,createProject,serializeProject,deserializeProject,pitchAt,createEditHistory,numberToExactTime,createSecondsEvent,createBeatEvent,createAnchoredProject,validateAnchoredProject,upgradeLegacyProject,serializeAnchoredProject,deserializeAnchoredProject,withProjectTempo,replaceAnchoredEvent,beatPitchAt,realizeAnchoredEvent,realizeAnchoredProject,anchorEventToBeats,anchorEventToSeconds,toAnchoredAudioEvents} from '../index.mjs';
import {createTempoMap,createConstantTempoMap,beatToSeconds,secondsToBeat,canonicalBeat,subtractBeats,addBeats,evaluateRhythmValue} from '../../xen-rhythm/index.mjs';
import {hzToPitch,pitchToHz} from '../../xen-math/index.mjs';
const root=hzToPitch(220),close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<=tol, a+' != '+b+' (tolerance '+tol+')');
const beatEvent=(overrides={})=>createBeatEvent({anchor:'beats',id:'glide',startBeat:0,durationBeats:4,amplitude:.2,pitchCurve:[{offsetBeats:0,pitch:root},{offsetBeats:4,pitch:root+1200}],...overrides});
const tempo=(mode='step',a=60,b=120)=>createTempoMap({points:[{beat:0,bpm:a,interpolation:mode},{beat:2,bpm:b,interpolation:'step'}]});
test('mixed time project migration preserves legacy events and tempo changes only affect beat anchors',()=>{
 const legacy=createProject([createNote({id:'free',start:.125,duration:.37,pitch:root})]);
 const upgraded=upgradeLegacyProject(deserializeProject(serializeProject(legacy)));
 assert.deepEqual(realizeAnchoredProject(upgraded),legacy);
 assert.deepEqual(deserializeAnchoredProject(serializeProject(legacy)),upgraded);
 const project=createAnchoredProject({tempoMap:createConstantTempoMap(120),events:[...upgraded.events,beatEvent()]});
 const changed=withProjectTempo(project,createConstantTempoMap(60));
 assert.equal(project.events[0],changed.events[0]);assert.equal(project.events[1],changed.events[1]);
 const p=realizeAnchoredProject(project),q=realizeAnchoredProject(changed);
 assert.equal(p.events[0],q.events[0]);assert.equal(p.events[1].duration,2);assert.equal(q.events[1].duration,4);
 assert.deepEqual(p.events[1].pitchCurve.map(v=>v.pitch),q.events[1].pitchCurve.map(v=>v.pitch));
 assert.deepEqual(deserializeAnchoredProject(serializeAnchoredProject(changed)),changed);
 assert.equal(validateAnchoredProject(project),project);
 assert.ok(Object.isFrozen(project)&&Object.isFrozen(project.events)&&Object.isFrozen(project.events[1].pitchCurve));
 assert.throws(()=>deserializeProject(serializeAnchoredProject(project))); // no silent loss of v2 metadata
});
test('exact beat coordinates, signed pickups and held pitch tails',()=>{
 const e=beatEvent({startBeat:'-1/3',durationBeats:'7/3',pitchCurve:[{offsetBeats:0,pitch:root},{offsetBeats:'1/3',pitch:root+100}]});
 assert.equal(e.startBeat,'-1/3');assert.equal(e.durationBeats,'7/3');
 close(beatPitchAt(e,'1/6'),root+50);close(beatPitchAt(e,'7/3'),root+100);
 const map=createConstantTempoMap(120,{beat:'-1/3',seconds:0});
 const v=realizeAnchoredEvent(e,map);close(v.start,0);close(v.duration,7/6);close(v.pitchCurve[1].offsetSeconds,1/6);
 close(pitchAt(v,v.duration),root+100);
 assert.throws(()=>realizeAnchoredEvent(e,createConstantTempoMap(120)));
 assert.equal(numberToExactTime(.5),'1/2');assert.equal(numberToExactTime(.1),'3602879701896397/36028797018963968');
 assert.equal(numberToExactTime(-0),'0/1');assert.equal(numberToExactTime(-.125),'-1/8');
 assert.throws(()=>numberToExactTime(Infinity));
});
test('exact affine warp inserts tempo knots within glides, not held notes',()=>{
 const e=beatEvent(),map=tempo(),v=realizeAnchoredEvent(e,map);
 assert.equal(v.duration,3);
 assert.deepEqual(v.pitchCurve,[{offsetSeconds:0,pitch:root},{offsetSeconds:2,pitch:root+600},{offsetSeconds:3,pitch:root+1200}]);
 for(let i=0;i<=120;i++){const b=i/30;close(pitchAt(v,beatToSeconds(map,b)),root+300*b);}
 const note=beatEvent({pitchCurve:[{offsetBeats:0,pitch:root}]});
 assert.equal(realizeAnchoredEvent(note,map).pitchCurve.length,1);
 const restored=anchorEventToBeats(createSecondsEvent(v),map);
 assert.deepEqual(restored.pitchCurve.map(p=>p.offsetBeats),['0/1','2/1','4/1']);
 assert.equal(restored.durationBeats,'4/1');
 assert.deepEqual(realizeAnchoredEvent(restored,map),v);
 assert.deepEqual(anchorEventToSeconds(e,map).event,v);
});
test('exact seconds-to-beats conversion respects binary64 coordinates rather than quantizing',()=>{
 const e=createSecondsEvent(createEvent({id:'free',start:.1,duration:.5,amplitude:.2,pitchCurve:[{offsetSeconds:0,pitch:root},{offsetSeconds:.25,pitch:root+60}]}));
 const m=createConstantTempoMap(120),b=anchorEventToBeats(e,m);
 assert.equal(b.startBeat,'3602879701896397/18014398509481984');
 assert.equal(b.durationBeats,'1/1');assert.equal(b.pitchCurve[1].offsetBeats,'1/2');
 assert.deepEqual(realizeAnchoredEvent(b,m),e.event);
 assert.equal(anchorEventToBeats(b,m),b);
 assert.equal(anchorEventToSeconds(e,m),e);
});
test('nonlinear ramps warp entire pitch contour; independent sampled forward error',()=>{
 for(const mode of ['linear-bpm','linear-period'])for(const [a,b] of [[60,120],[120,40],[30,240],[240,30]]){
  const m=tempo(mode,a,b),e=beatEvent({pitchCurve:[{offsetBeats:0,pitch:root},{offsetBeats:'5/4',pitch:root+713},{offsetBeats:'7/2',pitch:root-150}]});
  const v=realizeAnchoredEvent(e,m,{maxErrorCents:.05});
  assert.ok(v.pitchCurve.length>3);
  let max=0;
  for(let i=0;i<=1600;i++){
   const beat=i/400,t=beatToSeconds(m,beat);
   const expected=beat<=1.25?root+713*beat/1.25:beat<=3.5?root+713-863*(beat-1.25)/2.25:root-150;
   max=Math.max(max,Math.abs(pitchAt(v,t)-expected));
  }
  assert.ok(max<=.05,'sampled error '+max);
  close(v.duration,beatToSeconds(m,4));close(pitchAt(v,v.duration),root-150);
 }
});
test('explicit nonlinear inverse conversion preserves realized shape within sampled tolerance',()=>{
 for(const mode of ['linear-bpm','linear-period']){
  const m=tempo(mode,90,180),e=createSecondsEvent(createEvent({id:'real',start:.25,duration:2,amplitude:.4,pitchCurve:[{offsetSeconds:0,pitch:root},{offsetSeconds:.75,pitch:root+500},{offsetSeconds:1.5,pitch:root-200}]}));
  assert.throws(()=>anchorEventToBeats(e,m));
  const b=anchorEventToBeats(e,m,{mode:'numerical',maxErrorCents:.05}),v=realizeAnchoredEvent(b,m,{maxErrorCents:.05});
  close(v.start,e.event.start);close(v.duration,e.event.duration);
  for(let i=0;i<=1000;i++){
   const t=i/500,at=Math.min(v.duration,t);
   close(pitchAt(v,at),pitchAt(e.event,t),.101);
  }
  assert.equal(b.id,e.event.id);assert.equal(b.amplitude,e.event.amplitude);
 }
});
test('mixed polyphony realizes into legacy playback and seek slices',()=>{
 const m=tempo(),g=beatEvent(),fixed=createSecondsEvent(createNote({id:'fixed',start:1,duration:3,pitch:root+400}));
 const p=createAnchoredProject({tempoMap:m,events:[g,fixed]});
 const voices=toAnchoredAudioEvents(p,{audioStartSeconds:10,fromSeconds:1.5});
 assert.deepEqual(voices.map(v=>v.voiceId),['fixed','glide']);
 const v=voices.find(v=>v.voiceId==='glide');
 close(v.onsetAudioSeconds,10);close(v.releaseAudioSeconds,11.5);
 close(v.pitchCurve[0].hz,pitchToHz(root+450));close(v.pitchCurve[1].offsetSeconds,.5);
 close(voices[0].frequencyHz,pitchToHz(root+400));
});
test('history, atomic rejection, bounds and strict schemas',()=>{
 const map=tempo(),e=beatEvent(),p=createAnchoredProject({tempoMap:map,events:[e]});
 const history=createEditHistory(p,{normalize:validateAnchoredProject});
 assert.ok(history.commit(v=>withProjectTempo(v,createConstantTempoMap(80)),'Tempo'));
 assert.equal(history.snapshot().value.events[0],e);assert.ok(history.undo());assert.equal(history.snapshot().value,p);
 assert.ok(history.redo());assert.equal(history.snapshot().value.tempoMap.points[0].bpm,'80/1');
 const before=history.snapshot();
 assert.throws(()=>history.commit(v=>withProjectTempo(v,null)));assert.deepEqual(history.snapshot(),before);
 assert.throws(()=>replaceAnchoredEvent(p,'missing',e));
 assert.throws(()=>createAnchoredProject({events:[e]}));
 assert.throws(()=>createAnchoredProject({tempoMap:map,events:[e,createSecondsEvent(createNote({id:e.id,start:0,duration:1,pitch:root}))]}));
 assert.throws(()=>createBeatEvent({...e,startBeat:.5}));assert.throws(()=>createBeatEvent({...e,durationBeats:0}));
 assert.throws(()=>createBeatEvent({...e,pitchCurve:[{offsetBeats:1,pitch:root}]}));
 assert.throws(()=>validateAnchoredProject({...p,events:[{...e,startBeat:0}]}));
 assert.throws(()=>realizeAnchoredEvent(e,tempo('linear-bpm'),{maxErrorCents:.001,maxPoints:2}));
 assert.throws(()=>realizeAnchoredEvent(e,map,{maxPoints:2}));
 const big=beatEvent({startBeat:'9007199254740992',durationBeats:'1/2',pitchCurve:[{offsetBeats:0,pitch:root}]});
 assert.throws(()=>realizeAnchoredEvent(big,createConstantTempoMap(60)));
});

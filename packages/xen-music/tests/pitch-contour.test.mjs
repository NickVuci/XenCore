import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../../xen-math/index.mjs';
import {createTempoMap} from '../../xen-rhythm/index.mjs';
import {createSecondsEvent,createBeatEvent,createAnchoredProject,validateAnchoredProject,beatPitchAt,pitchAt,
 bindPitchContour,detachPitchContour,isPitchAnchoredContour,realizeNativePitchContour,createPitchContourProject,
 realizePitchContourProject,toPitchContourAudioEvents,retunePitchContourProject,withPitchContourTempo,
 transposePitchContourProjectExact,translatePitchContourProject,translatePitchContour} from '../index.mjs';
const ratio=(n,d=1n)=>m.normalizeIntervalValue(m.makeRationalExpr(m.BigRational.from(n,d)));
const cents=f=>1200*Math.log2(f);
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b} (tol ${tol})`);
const context=(hz,divisions=12,rootId='r')=>{
 const t=m.createEqualDivisionTuning({id:'t',rootHz:hz,period:ratio(2n),divisions});
 return m.createPitchIdentityContext([{id:rootId,hz}],m.createPitchReferenceCollection([m.createTuningPitchReference('t',t)]),[{referenceId:'t',rootId}]);
};
const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:2,bpm:120,interpolation:'step'}]});
const beat=createBeatEvent({anchor:'beats',id:'b',startBeat:0,durationBeats:2,amplitude:.2,pitchCurve:[
 {offsetBeats:0,pitch:cents(220)},{offsetBeats:1,pitch:cents(220)+600},{offsetBeats:'3/2',pitch:cents(220)+900}]});
const sec=createSecondsEvent({id:'s',start:0,duration:1,amplitude:.2,pitchCurve:[
 {offsetSeconds:0,pitch:cents(330)},{offsetSeconds:.25,pitch:cents(330)-70}]});
const degree=m.degreePitchIdentity({referenceId:'t',memberId:'step-7',periodIndex:0n});
test('absolute is default; explicit binding preserves native knot times, curves, held tail and amplitude',()=>{
 const c=context(220),p=createPitchContourProject({context:c,tempoMap:map,events:[beat,sec]});
 assert.equal(p.events[0],beat);assert.equal(p.events[1],sec);
 assert.equal(isPitchAnchoredContour(beat),false);
 for(const [e,k] of [[beat,1],[sec,1]]){
  const a=bindPitchContour(e,c,degree,{knotIndex:k});
  assert.equal(a.offsets[k].cents,0);assert.ok(Object.isFrozen(a.offsets[0]));
  const d=detachPitchContour(a,c),original=e.anchor==='beats'?e:e.event,n=d.anchor==='beats'?d:d.event;
  assert.equal(n.amplitude,original.amplitude);
  for(let i=0;i<n.pitchCurve.length;i++){const {pitch,...time}=n.pitchCurve[i],{pitch:expected,...oldTime}=original.pitchCurve[i];assert.deepEqual(time,oldTime);near(pitch,expected);}
  if(e.anchor==='beats')for(let i=0;i<=32;i++)near(beatPitchAt(d,`${i}/16`),beatPitchAt(e,`${i}/16`));
  else for(let i=0;i<=32;i++)near(pitchAt(d.event,i/32),pitchAt(e.event,i/32));
  assert.throws(()=>validateAnchoredProject({format:'xen-music-anchored',tempoMap:map,events:[a]}));
 }
});
test('degree retuning changes anchor but not contour or absolute events; tempo remains independent',()=>{
 const c=context(220),d=context(330,19),a=bindPitchContour(beat,c,degree,{mode:'align'});
 const p=createPitchContourProject({context:c,tempoMap:map,events:[a,sec]});
 const q=retunePitchContourProject(p,d);
 assert.equal(q.events[0],a);assert.equal(q.events[1],sec);
 const n=realizeNativePitchContour(a,d);
 for(let i=0;i<=64;i++){
  const b=i/32,expected=cents(330)+1200*7/19+600*Math.min(b,1.5);
  near(beatPitchAt(n,`${i}/32`),expected);
 }
 const fast=createTempoMap({points:[{beat:0,bpm:120,interpolation:'step'}]});
 const r=withPitchContourTempo(q,fast);
 assert.equal(r.events[0],a);
 near(realizePitchContourProject(r).events[0].duration,1);
 near(realizePitchContourProject(q).events[0].duration,2*Math.log(2));
 assert.equal(realizePitchContourProject(r).events[1],sec.event);
 assert.throws(()=>retunePitchContourProject(p,context(220,12,'different')));
});
test('exact composition and inverse, degree policy, mixed group and freeform offset',()=>{
 const c=context(220),a=bindPitchContour(beat,c,m.intervalPitchIdentity('r',ratio(3n,2n)),{mode:'align'});
 const p=createPitchContourProject({context:c,tempoMap:map,events:[a,sec]});
 const q=transposePitchContourProjectExact(p,['b','s'],ratio(5n,4n));
 assert.equal(m.intervalValueKey(q.events[0].pitchAnchor.interval),m.intervalValueKey(ratio(15n,8n)));
 assert.equal(q.events[0].offsets,a.offsets);assert.equal(isPitchAnchoredContour(q.events[1]),false);
 near(realizeNativePitchContour(q.events[0],c).pitchCurve[0].pitch,cents(220*15/8));
 near(q.events[1].event.pitchCurve[0].pitch,cents(330*5/4));
 const r=transposePitchContourProjectExact(q,['b','s'],ratio(4n,5n));
 assert.equal(m.intervalValueKey(r.events[0].pitchAnchor.interval),m.intervalValueKey(a.pitchAnchor.interval));
 const v=translatePitchContourProject(r,['b'],17.25);
 assert.equal(v.events[0].pitchAnchor,r.events[0].pitchAnchor);assert.equal(v.events[0].offsets,a.offsets);
 near(v.events[0].displacementCents,17.25);
 const degreeProject=createPitchContourProject({context:c,tempoMap:map,events:[bindPitchContour(beat,c,degree,{mode:'align'})]});
 assert.throws(()=>transposePitchContourProjectExact(degreeProject,['b'],ratio(3n,2n)));
 const converted=transposePitchContourProjectExact(degreeProject,['b'],ratio(3n,2n),{degreePolicy:'to-interval'});
 assert.equal(converted.events[0].pitchAnchor.kind,'interval');
 near(realizeNativePitchContour(converted.events[0],c).pitchCurve[0].pitch,cents(220)+700+cents(1.5));
});
test('independent nonlinear tempo oracle over entire trajectory, including held tail',()=>{
 const c=context(220),a=bindPitchContour(beat,c,m.intervalPitchIdentity('r',ratio(3n,2n)),{mode:'align'});
 const p=createPitchContourProject({context:c,tempoMap:map,events:[a,sec]});
 const e=realizePitchContourProject(p,{maxErrorCents:.025}).events[0];
 for(let i=0;i<=2000;i++){
  const t=2*Math.log(2)*i/2000,b=2*Math.expm1(t/2);
  near(pitchAt(e,Math.min(e.duration,t)),cents(330)+600*Math.min(b,1.5),.025001);
 }
 const audio=toPitchContourAudioEvents(p,{fromSeconds:.2,warp:{maxErrorCents:.025}});
 assert.equal(audio.length,2);
 const hz=audio.find(x=>x.voiceId==='b').pitchCurve[0].hz;
 near(cents(hz),cents(330)+1200*Math.expm1(.1),.025001);
});
test('reject unresolved roots, invalid anchor, nonplayable interior knot, lost precision and partial group edits',()=>{
 const c=context(220),a=bindPitchContour(beat,c,degree,{mode:'align'});
 const p=createPitchContourProject({context:c,tempoMap:map,events:[a,sec]});
 const before=realizePitchContourProject(p);
 assert.throws(()=>bindPitchContour(beat,c,m.absolutePitchIdentity(cents(220))));
 assert.throws(()=>bindPitchContour(beat,c,m.intervalPitchIdentity('missing',ratio(1n))));
 assert.throws(()=>retunePitchContourProject(p,context(10000)));
 assert.throws(()=>translatePitchContourProject(p,['b','s'],1e-20));
 assert.throws(()=>translatePitchContourProject(p,['b','missing'],100));
 assert.throws(()=>createPitchContourProject({context:c,tempoMap:map,events:[a,a]}));
 const bad=createBeatEvent({...beat,pitchCurve:[{offsetBeats:0,pitch:cents(220)},{offsetBeats:1,pitch:cents(20000)},{offsetBeats:2,pitch:cents(220)}]});
 assert.throws(()=>bindPitchContour(bad,c,degree));
 assert.equal(realizePitchContourProject(p),before);assert.equal(p.events[0],a);
});
test('translation onto the anchor pitch stores exact zero for an absorbed residual; vanishing moves still reject',()=>{
 const c=context(220),zero=bindPitchContour(sec,c,degree,{knotIndex:1,mode:'align'}),base=m.resolveMusicalPitch(c,degree).pitch;
 assert.equal(zero.displacementCents,0);
 let found=null;
 for(let i=1;i<=4000&&!found;i++){
  const a=translatePitchContour(zero,c,-i*0.0371),origin=realizeNativePitchContour(a,c).event.pitchCurve[1].pitch,delta=base-origin,r=a.displacementCents+delta;
  if(r!==0&&base+r===base)found={a,origin,delta};
 }
 assert.ok(found,'deterministic absorbed-residual case');
 const {a,origin,delta}=found,before=realizeNativePitchContour(a,c).event.pitchCurve.map(k=>k.pitch);
 const q=translatePitchContour(a,c,delta),after=realizeNativePitchContour(q,c).event.pitchCurve.map(k=>k.pitch);
 assert.equal(q.displacementCents,0);assert.equal(q.pitchAnchor,a.pitchAnchor);assert.equal(q.knotIndex,1);
 assert.equal(after[1],base);assert.notEqual(origin,base);
 for(let i=0;i<after.length;i++)near(after[i]-before[i],delta);
 assert.throws(()=>translatePitchContour(zero,c,1e-20),/precision/);
 assert.throws(()=>translatePitchContour(a,c,1e-20),/precision/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createAnchoredProject,createBeatEvent,createSecondsEvent,createEvent,planPitchTranslation,planPitchAnchorQuantization,planPitchKnotRetuning,commitPitchEdit,beatPitchAt,pitchAt,serializeAnchoredProject,withProjectTempo} from '../index.mjs';
import {createTempoMap} from '../../xen-rhythm/index.mjs';
import {BigRational,makeRationalExpr,normalizeIntervalValue,createEqualDivisionTuning,createTuningPitchReference,createPitchReferenceCollection,hzToPitch} from '../../xen-math/index.mjs';
const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:4,bpm:120,interpolation:'step'}]});
const beat=createBeatEvent({anchor:'beats',id:'b',startBeat:'1/3',durationBeats:'7/3',amplitude:.2,pitchCurve:[{offsetBeats:'0/1',pitch:9000},{offsetBeats:'2/3',pitch:9300},{offsetBeats:'5/3',pitch:8900}]});
const sec=createSecondsEvent(createEvent({id:'s',start:.2,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:9100},{offsetSeconds:.5,pitch:9200}]}));
const untouched=createSecondsEvent(createEvent({id:'u',start:2,duration:1,amplitude:.1,pitchCurve:[{offsetSeconds:0,pitch:9400}]}));
const p=createAnchoredProject({tempoMap:map,events:[beat,sec,untouched]});
const period=normalizeIntervalValue(makeRationalExpr(BigRational.from(2n)));
const c=createPitchReferenceCollection([createTuningPitchReference('ed',createEqualDivisionTuning({id:'t',rootHz:32,period,divisions:12}))]);
test('mixed anchors translate every native knot, preserve temporal identity and held tail',()=>{
 for(let delta=-500;delta<=500;delta+=17){
  const plan=planPitchTranslation(p,['s','b'],delta),q=commitPitchEdit(p,plan);
  assert.equal(q.tempoMap,map);assert.equal(q.events[2],untouched);
  const b=q.events[0],s=q.events[1].event;
  assert.equal(b.startBeat,beat.startBeat);assert.equal(b.durationBeats,beat.durationBeats);
  assert.deepEqual(b.pitchCurve.map(k=>k.offsetBeats),beat.pitchCurve.map(k=>k.offsetBeats));
  assert.equal(s.start,sec.event.start);assert.equal(s.duration,sec.event.duration);
  assert.deepEqual(s.pitchCurve.map(k=>k.offsetSeconds),sec.event.pitchCurve.map(k=>k.offsetSeconds));
  for(let i=0;i<=7;i++)assert.ok(Math.abs(beatPitchAt(b, i+'/3')-beatPitchAt(beat,i+'/3')-delta)<1e-9);
  for(let i=0;i<=10;i++)assert.ok(Math.abs(pitchAt(s,i/10)-pitchAt(sec.event,i/10)-delta)<1e-9);
  assert.equal(plan.realized.events[2],untouched.event);
 }
});
test('explicit anchor quantization shifts group and constrains full trajectory',()=>{
 const plan=planPitchAnchorQuantization(p,['b','s'],c,{anchor:{eventId:'b',knotIndex:1},targetPitch:9501,maxPitch:9450});
 assert.equal(plan.guide.pitch,9400);assert.equal(plan.deltaCents,100);
 assert.deepEqual(plan.project.events[0].pitchCurve.map(k=>k.pitch),[9100,9400,9000]);
 assert.deepEqual(plan.project.events[1].event.pitchCurve.map(k=>k.pitch),[9200,9300]);
 assert.throws(()=>planPitchAnchorQuantization(p,['b'],c,{anchor:{eventId:'s',knotIndex:0}}),/anchor/);
 assert.throws(()=>planPitchAnchorQuantization(p,['b'],c,{anchor:{eventId:'b',knotIndex:0},selection:'none'}),/no eligible/);
});
test('per-knot retuning is separate and retains native offsets',()=>{
 const q=planPitchKnotRetuning(p,['b','s'],c,{direction:'higher'});
 assert.equal(q.targets.length,5);assert.equal(q.project.events[2],untouched);
 assert.deepEqual(q.project.events[0].pitchCurve.map(k=>k.offsetBeats),beat.pitchCurve.map(k=>k.offsetBeats));
 assert.equal(q.project,p);
 const shifted=planPitchTranslation(p,['b','s'],37).project;
 const retuned=planPitchKnotRetuning(shifted,['b','s'],c);
 assert.deepEqual(retuned.project.events[0].pitchCurve.map(k=>k.pitch),[9000,9300,8900]);
});
test('atomic failure, immutable plans, no-op and stale/forged rejection',()=>{
 const before=serializeAnchoredProject(p),plan=planPitchTranslation(p,['b'],50);
 assert.ok(Object.isFrozen(plan));assert.equal(planPitchTranslation(p,['b'],0).project,p);
 assert.throws(()=>commitPitchEdit(plan.project,plan),/stale/);
 assert.throws(()=>commitPitchEdit(p,{...plan}),/stale/);
 assert.throws(()=>planPitchTranslation(p,['b'],1000,{maxPitch:9500}),/bounds/);
 assert.throws(()=>planPitchTranslation(p,['b','b'],0),/unique/);
 assert.throws(()=>planPitchTranslation(p,['missing'],0),/unknown/);
 assert.throws(()=>planPitchTranslation(p,['b'],1e-20),/precision/);
 assert.throws(()=>planPitchKnotRetuning(p,['b'],c,{selection:'none'}),/no eligible/);
 assert.equal(serializeAnchoredProject(p),before);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {createAnchoredProject,createBeatEvent,createSecondsEvent,createNote,planCollectionOnsetEdit,commitCollectionOnsetEdit,quantizeCollectionOnsets,realizeAnchoredProject} from '../index.mjs';
import {createTempoMap,createConstantTempoMap,createPulseReferenceCollection,projectBeat} from '../../xen-rhythm/index.mjs';
const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:4,bpm:240,interpolation:'step'}]}),c=createPulseReferenceCollection({period:2,streams:[{id:'two',count:2},{id:'three',count:3}]}),selection=[{gridId:'three',levelId:'pulse'}];
const beat=(id,startBeat)=>createBeatEvent({id,anchor:'beats',startBeat,durationBeats:'2/3',amplitude:.1,pitchCurve:[{offsetBeats:0,pitch:9000},{offsetBeats:'1/3',pitch:9400},{offsetBeats:'2/3',pitch:9200}]});
test('native beat quantization and nonlinear move preview use one exact committed snapshot',()=>{
 const a=beat('a','1/2'),b=beat('b','5/6'),other=beat('other',3),p=createAnchoredProject({tempoMap:map,events:[a,b,other]});
 const q=quantizeCollectionOnsets(p,['a','b'],c,{selection});
 assert.equal(q.events[0].startBeat,'2/3');assert.equal(q.events[1].startBeat,'1/1');assert.equal(q.events[2],other);
 const plan=planCollectionOnsetEdit(p,['a','b'],c,{selection,targetSeconds:projectBeat(map,'4/3').seconds});
 assert.equal(plan.guide.beat,'4/3');assert.equal(plan.project.events[1].startBeat,'5/3');
 assert.deepEqual(plan.project.events[0].pitchCurve,a.pitchCurve);assert.equal(plan.project.events[0].durationBeats,a.durationBeats);
 assert.equal(commitCollectionOnsetEdit(p,plan),plan.project);assert.deepEqual(plan.realized,realizeAnchoredProject(plan.project));
 assert.throws(()=>commitCollectionOnsetEdit(q,plan),/stale/);assert.throws(()=>commitCollectionOnsetEdit(p,{...plan}),/stale/);
 assert.equal(p.events[0],a);assert.ok(Object.isFrozen(plan));
});
test('seconds anchor group spacing, freeform target and no-guide policy',()=>{
 const a=createSecondsEvent(createNote({id:'a',start:.125,duration:.25,pitch:9000})),b=createSecondsEvent(createNote({id:'b',start:.375,duration:.5,pitch:9100})),p=createAnchoredProject({tempoMap:createConstantTempoMap(120),events:[a,b]});
 const q=quantizeCollectionOnsets(p,['a','b'],c,{selection});
 assert.equal(q.events[0].event.start,0);assert.equal(q.events[1].event.start,.25);
 const plan=planCollectionOnsetEdit(p,['a','b'],c,{targetSeconds:.7,snap:false,selection:'none'});
 assert.equal(plan.guide,null);assert.equal(plan.project.events[0].event.start,.7);assert.equal(plan.project.events[1].event.start,.95);
 assert.equal(plan.project.events[1].event.duration,.5);assert.deepEqual(plan.project.events[0].event.pitchCurve,a.event.pitchCurve);
 assert.throws(()=>quantizeCollectionOnsets(p,['a'],c,{selection:'none'}),/No eligible/);
 const mixed=createAnchoredProject({tempoMap:map,events:[a,beat('b',1)]});assert.throws(()=>planCollectionOnsetEdit(mixed,['a','b'],c),/same-anchor/);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {createAnchoredProject,createBeatEvent,createSecondsEvent,createNote,changeTemporalAnchor,quantizeAnchoredOnsets} from '../index.mjs';
import {createConstantTempoMap,createReferenceGrid} from '../../xen-rhythm/index.mjs';
const tempoMap=createConstantTempoMap(120),grid=createReferenceGrid({period:1});
const beat=(id,startBeat)=>createBeatEvent({anchor:'beats',id,startBeat,durationBeats:'2/3',amplitude:.1,pitchCurve:[{offsetBeats:'0/1',pitch:9000},{offsetBeats:'1/3',pitch:9500}]});
test('beat group quantization preserves exact spacing, duration, contour and unrelated event',()=>{
 const a=beat('a','1/3'),b=beat('b','5/6'),c=beat('c','3/1'),p=createAnchoredProject({tempoMap,events:[a,b,c]});
 const q=quantizeAnchoredOnsets(p,['a','b'],grid);
 assert.equal(q.events[0].startBeat,'0/1');assert.equal(q.events[1].startBeat,'1/2');assert.deepEqual(q.events[0].pitchCurve,a.pitchCurve);assert.equal(q.events[1].durationBeats,'2/3');assert.equal(q.events[2],c);assert.equal(p.events[0],a);
});
test('seconds group and explicit conversion, no mixed-domain guessing',()=>{
 const a=createSecondsEvent(createNote({id:'a',start:.125,duration:.2,pitch:9000})),b=createSecondsEvent(createNote({id:'b',start:.375,duration:.4,pitch:9100})),p=createAnchoredProject({tempoMap,events:[a,b]});
 const q=quantizeAnchoredOnsets(p,['a','b'],grid);
 assert.equal(q.events[0].event.start,0);assert.equal(q.events[1].event.start,.25);assert.equal(q.events[1].event.duration,.4);
 const r=changeTemporalAnchor(p,['a'],'beats');assert.equal(r.events[0].startBeat,'1/4');assert.equal(r.events[1],b);
 assert.throws(()=>quantizeAnchoredOnsets(r,['a','b'],grid),/same-anchor/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {hzToPitch,pitchToHz} from '../../../public/xen-tune-core.browser.js';
import {PROJECT_FORMAT,createEvent,createNote,createProject,validateProject,pitchAt,slicePitchCurve,
  addEvent,replaceEvent,removeEvent,moveEvent,resizeEvent,setAmplitude,projectDuration,
  serializeProject,deserializeProject} from '../model.mjs';
const note=(id='a',extra={})=>createNote({id,start:.123456789,duration:1.25,pitch:hzToPitch(317.25),...extra});
const curve=()=>createEvent({id:'curve',start:.25,duration:2,amplitude:.2,
  pitchCurve:[{offsetSeconds:0,pitch:hzToPitch(220)},{offsetSeconds:.5,pitch:hzToPitch(440)},
    {offsetSeconds:1.5,pitch:hzToPitch(330)}]});
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);

test('constant notes and arbitrary continuous time/pitch',()=>{
  const e=note();
  assert.equal(e.start,.123456789);assert.equal(e.pitchCurve.length,1);
  close(pitchToHz(pitchAt(e,.735)),317.25);
  assert.equal(pitchAt(e,e.duration),e.pitchCurve[0].pitch);
  assert.equal(e.amplitude,.14);
  assert.equal(createNote({id:'low',start:0,duration:1,pitch:hzToPitch(.5)}).pitchCurve.length,1);
});
test('piecewise logarithmic interpolation and final hold',()=>{
  const e=curve();
  close(pitchToHz(pitchAt(e,.25)),220*Math.sqrt(2));
  close(pitchToHz(pitchAt(e,1)),Math.sqrt(440*330));
  assert.equal(pitchAt(e,.5),e.pitchCurve[1].pitch);
  assert.equal(pitchAt(e,2),e.pitchCurve[2].pitch);
  assert.throws(()=>pitchAt(e,-.1));assert.throws(()=>pitchAt(e,2.1));
});
test('curve slicing enters segment, preserves subsequent knots, handles final hold',()=>{
  const e=curve(),s=slicePitchCurve(e,.25);
  assert.deepEqual(s.map(p=>p.offsetSeconds),[0,.25,1.25]);
  close(pitchToHz(s[0].pitch),220*Math.sqrt(2));
  assert.deepEqual(slicePitchCurve(e,.5).map(p=>p.offsetSeconds),[0,1]);
  assert.deepEqual(slicePitchCurve(e,2),[{offsetSeconds:0,pitch:e.pitchCurve[2].pitch}]);
  assert.deepEqual(slicePitchCurve(e,0),e.pitchCurve);
});
test('polyphony, including coincident unisons, is unrestricted',()=>{
  const p=createProject([note('a'),note('b'),curve()]);
  assert.equal(p.events.length,3);assert.equal(projectDuration(p),2.25);
  assert.equal(projectDuration(createProject()),0);
  assert.throws(()=>createProject([note(),note()]),/Duplicate/);
});
test('untrusted input is detached and canonical values are immutable and shared',()=>{
  const original=JSON.parse(JSON.stringify(curve())),p=createProject([original]);
  original.pitchCurve[0].pitch=0;
  const q=addEvent(p,note());
  assert.throws(()=>{q.events[0].pitchCurve[0].pitch=1;},TypeError);
  assert.throws(()=>q.events.push(note('x')),TypeError);
  assert.equal(q.events[0],p.events[0]);
  assert.notEqual(p.events[0].pitchCurve[0].pitch,0);
  assert.equal(p.events.length,1);
  assert.equal(validateProject(p),p);
  assert.throws(()=>validateProject(Object.freeze({format:PROJECT_FORMAT,events:[{bad:true}]})));
});
test('add, replace, remove, amplitude change are immutable and preserve identity',()=>{
  const p=createProject([note()]),q=addEvent(p,note('b'));
  const r=replaceEvent(q,'a',note('a',{duration:3}));
  const s=setAmplitude(r,'b',0), t=removeEvent(s,'a');
  assert.equal(q.events[0].duration,1.25);assert.equal(r.events[0].duration,3);
  assert.equal(t.events.length,1);assert.equal(t.events[0].amplitude,0);
  assert.equal(s.events.length,2);assert.equal(p.events.length,1);
  assert.throws(()=>replaceEvent(p,'a',note('b')),/retain/);
  assert.throws(()=>removeEvent(p,'unknown'),/Unknown/);
  assert.throws(()=>addEvent(p,note()),/Duplicate/);
  assert.throws(()=>setAmplitude(p,'a',1.1));
});
test('move preserves duration and contour; shift is not quantized',()=>{
  const p=createProject([curve()]),q=moveEvent(p,'curve',{deltaSeconds:.123,deltaCents:37.125});
  const a=p.events[0],b=q.events[0];close(b.start,.373);
  assert.equal(a.duration,b.duration);
  for(let i=0;i<a.pitchCurve.length;i++){
    assert.equal(a.pitchCurve[i].offsetSeconds,b.pitchCurve[i].offsetSeconds);
    close(b.pitchCurve[i].pitch-a.pitchCurve[i].pitch,37.125);
  }
  assert.throws(()=>moveEvent(p,'curve',{deltaSeconds:-1}));
  assert.throws(()=>moveEvent(p,'curve',{deltaCents:Infinity}));
});
test('resize stretches and compresses time without changing pitch',()=>{
  const p=createProject([curve()]);
  for(const duration of [.5,4.25]){
    const q=resizeEvent(p,'curve',duration),e=q.events[0];
    assert.equal(e.duration,duration);assert.equal(e.start,p.events[0].start);
    assert.deepEqual(e.pitchCurve.map(x=>x.pitch),p.events[0].pitchCurve.map(x=>x.pitch));
    close(e.pitchCurve[1].offsetSeconds,duration/4);
    close(e.pitchCurve[2].offsetSeconds,duration*3/4);
  }
  assert.throws(()=>resizeEvent(p,'curve',0));assert.throws(()=>resizeEvent(p,'curve',-1));
  const e=createEvent({...curve(),pitchCurve:[{offsetSeconds:0,pitch:1},{offsetSeconds:2,pitch:2}]});
  assert.equal(resizeEvent(createProject([e]),'curve',.123).events[0].pitchCurve[1].offsetSeconds,.123);
});
test('JSON preserves numerical values and version, rejects incompatible formats',()=>{
  const p=createProject([note(),curve()]);
  assert.equal(p.format,PROJECT_FORMAT);
  assert.deepEqual(deserializeProject(serializeProject(p)),p);
  assert.equal(serializeProject(deserializeProject(serializeProject(p))),serializeProject(p));
  for(const json of ['{','null','[]','{"format":"future","events":[]}',
    '{"format":"xen-music-v1","events":[],"other":true}','{"format":"xen-music-v1"}'])
    assert.throws(()=>deserializeProject(json));
  assert.throws(()=>deserializeProject({}));assert.throws(()=>validateProject({...p,format:'other'}));
});
test('invalid event values and malformed curves rejected without coercion',()=>{
  const a=curve();
  for(const extra of [{id:''},{id:3},{start:-1},{start:'0'},{start:Infinity},
    {duration:0},{duration:NaN},{duration:Infinity},{start:1e30,duration:1},
    {amplitude:-1},{amplitude:1.1},{amplitude:NaN},{other:1},{pitchCurve:[]},
    {pitchCurve:[{offsetSeconds:.1,pitch:1}]},
    {pitchCurve:[{offsetSeconds:0,pitch:1},{offsetSeconds:0,pitch:2}]},
    {pitchCurve:[{offsetSeconds:0,pitch:1},{offsetSeconds:3,pitch:2}]},
    {pitchCurve:[{offsetSeconds:0,pitch:Infinity}]},
    {pitchCurve:[{offsetSeconds:0,pitch:2e6}]},
    {pitchCurve:[{offsetSeconds:0,pitch:-2e6}]},
    {pitchCurve:[{offsetSeconds:0,pitch:'100'}]},
    {pitchCurve:Array(1)},{pitchCurve:Array(16385).fill({offsetSeconds:0,pitch:1})}])
    assert.throws(()=>createEvent({...a,...extra}),JSON.stringify(extra).slice(0,80));
  assert.throws(()=>createProject(Array(16385)));
  assert.throws(()=>createProject(Array(1)));
});

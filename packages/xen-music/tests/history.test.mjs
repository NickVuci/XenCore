import test from 'node:test';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createEditHistory,createProject,createEvent,createNote,addEvent,removeEvent,replaceEvent,
  shiftedEvent,stretchedEvent,moveEvent,projectDuration,projectPointCount,validateProject} from '../index.mjs';
const note=(id,start=0)=>createNote({id,start,duration:1,pitch:9000});
const normalize=validateProject;
test('atomic transactions, undo/redo, branching, baseline and no-op',()=>{
  const first=createProject([note('a')]),h=createEditHistory(first,{normalize,limit:3});
  assert.equal(h.snapshot().dirty,false);
  assert.equal(h.commit(p=>moveEvent(p,'a',{})),false);
  assert.equal(h.commit(p=>addEvent(p,note('b'))),true);
  const second=h.snapshot().value;
  assert.equal(h.snapshot().dirty,true);
  h.markExported();assert.equal(h.snapshot().dirty,false);
  h.undo();assert.equal(h.snapshot().value,first);assert.equal(h.snapshot().dirty,true);
  h.redo();assert.equal(h.snapshot().value,second);assert.equal(h.snapshot().dirty,false);
  h.undo();h.commit(p=>addEvent(p,note('c')));assert.equal(h.snapshot().canRedo,false);
  const before=h.snapshot();
  assert.throws(()=>h.commit(p=>addEvent(p,note('a'))),/Duplicate/);
  assert.deepEqual(h.snapshot(),before);
  assert.throws(()=>h.replace({format:'bad',events:[]}));assert.deepEqual(h.snapshot(),before);
  h.replace(first);assert.equal(h.snapshot().canUndo,false);assert.equal(h.snapshot().dirty,false);
  h.replace(second,{dirty:true});assert.equal(h.snapshot().dirty,true);
});
test('history limit and shared immutable unchanged events',()=>{
  const h=createEditHistory(createProject([note('a'),note('b')]),{normalize,limit:2});
  const original=h.snapshot().value.events[1];
  for(let i=0;i<4;i++)h.commit(p=>moveEvent(p,'a',{deltaSeconds:1}));
  assert.equal(h.snapshot().value.events[1],original);
  assert.ok(h.undo());assert.ok(h.undo());assert.equal(h.undo(),false);
  assert.equal(h.snapshot().value.events[0].start,2);
});
test('cached metadata and targeted preview; no-op replacement identity',()=>{
  const p=createProject([note('a'),note('b',4)]);
  assert.equal(projectDuration(p),5);assert.equal(projectPointCount(p),2);
  const e=shiftedEvent(p.events[0],{deltaSeconds:10,deltaCents:4});
  assert.equal(projectDuration(p),5);
  const q=replaceEvent(p,'a',e);assert.equal(projectDuration(q),11);
  assert.equal(q.events[1],p.events[1]);assert.equal(replaceEvent(q,'a',e),q);
  assert.equal(replaceEvent(q,'a',JSON.parse(JSON.stringify(e))),q);
  assert.equal(stretchedEvent(e,e.duration),e);
  assert.equal(projectDuration(removeEvent(q,'a')),5);
});
test('5,000 events / 50,000 points: preview touches only target, commits share unchanged objects',()=>{
  const p=createProject(Array.from({length:5000},(_,i)=>createEvent({id:String(i),start:i*.1,
    duration:1,amplitude:.1,pitchCurve:Array.from({length:10},(_,j)=>({offsetSeconds:j*.1,pitch:9000+j}))})));
  const t=performance.now();let preview;
  for(let i=0;i<1000;i++)preview=shiftedEvent(p.events[0],{deltaSeconds:i*.001,deltaCents:i*.01});
  const previewMs=performance.now()-t;
  const q=replaceEvent(p,'0',preview);
  assert.equal(projectPointCount(q),50000);
  for(let i=1;i<5000;i++)assert.equal(q.events[i],p.events[i]);
  assert.equal(p.events[0].start,0);
  assert.ok(previewMs<10000,'preview smoke budget exceeded');
  const h=createEditHistory(q,{normalize});const c=performance.now();
  for(let i=0;i<64;i++)h.commit(v=>moveEvent(v,'0',{deltaSeconds:.001}));
  const commitMs=performance.now()-c;
  assert.ok(commitMs<10000,'commit smoke budget exceeded');
  console.log('Editing smoke: 1000 targeted previews '+previewMs.toFixed(2)+' ms; 64 commits '+commitMs.toFixed(2)+' ms; 4999 shared events.');
});

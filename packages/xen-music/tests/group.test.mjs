import test from 'node:test';
import assert from 'node:assert/strict';
import {createProject,createNote,replaceEvents,removeEvents,shiftedEvent,createEditHistory,validateProject} from '../index.mjs';
const note=(id,start)=>createNote({id,start,duration:1,pitch:9000});
test('atomic group operations validate all IDs and share untouched objects',()=>{
 const p=createProject([note('a',0),note('b',1),note('c',2)]);
 const a=shiftedEvent(p.events[0],{deltaSeconds:2,deltaCents:15}),b=shiftedEvent(p.events[1],{deltaSeconds:2,deltaCents:15});
 const q=replaceEvents(p,[b,a]);assert.deepEqual(q.events,[a,b,p.events[2]]);
 assert.equal(q.events[2],p.events[2]);assert.equal(replaceEvents(q,[a,b]),q);
 assert.equal(replaceEvents(p,[]),p);assert.equal(removeEvents(p,[]),p);
 for(const replacements of [[a,a],[a,note('missing',0)],[a,{...b,duration:-1}]]){
   assert.throws(()=>replaceEvents(p,replacements));assert.equal(p.events[0].start,0);
 }
 assert.throws(()=>removeEvents(p,['a','missing']),/Unknown/);
 const r=removeEvents(q,['b','a','a']);assert.deepEqual(r.events,[p.events[2]]);
});
test('group history is atomic, descriptive, and leaves labels unchanged on rejected/no-op edits',()=>{
 const p=createProject([note('a',0),note('b',1),note('c',2)]);
 const h=createEditHistory(p,{normalize:validateProject});
 assert.equal(h.snapshot().lastAction,null);
 assert.ok(h.commit(v=>removeEvents(v,['a','b']),'Delete 2 events'));
 const after=h.snapshot();assert.equal(after.undoLabel,'Delete 2 events');assert.equal(after.redoLabel,null);
 assert.equal(after.lastAction,'Delete 2 events');
 assert.throws(()=>h.commit(v=>removeEvents(v,['a']),'Invalid'));assert.deepEqual(h.snapshot(),after);
 assert.equal(h.commit(v=>v,'No change'),false);assert.deepEqual(h.snapshot(),after);
 h.undo();assert.equal(h.snapshot().value,p);assert.equal(h.snapshot().redoLabel,'Delete 2 events');
 assert.equal(h.snapshot().lastAction,'Undo: Delete 2 events');
 h.redo();assert.equal(h.snapshot().value,after.value);assert.equal(h.snapshot().lastAction,'Redo: Delete 2 events');
 h.undo();h.commit(v=>removeEvents(v,['c']),'Delete event');assert.equal(h.snapshot().redoLabel,null);
 h.replace(p);assert.equal(h.snapshot().lastAction,null);assert.equal(h.snapshot().undoLabel,null);
});
test('large group replacement and deletion keep unaffected identities',()=>{
 const p=createProject(Array.from({length:5000},(_,i)=>note(String(i),i)));
 const t=performance.now(),q=replaceEvents(p,p.events.slice(0,2500).map(e=>shiftedEvent(e,{deltaSeconds:.25})));
 const r=removeEvents(q,q.events.slice(0,2500).map(e=>e.id));
 assert.equal(r.events.length,2500);assert.ok(r.events.every((e,i)=>e===p.events[i+2500]));
 console.log('Group editing smoke: 2500 moved and deleted of 5000 in '+(performance.now()-t).toFixed(2)+' ms.');
});

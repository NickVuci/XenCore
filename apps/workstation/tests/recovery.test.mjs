import test from 'node:test';
import assert from 'node:assert/strict';
import {createRecovery,RECOVERY_KEY} from '../recovery.mjs';
import {createDocumentHistory,normalizeDocument} from '../document.mjs';
import {serializeWorkstation,deserializeWorkstation} from '../project-file.mjs';
import {createProject,createNote,addEvent} from '../../../packages/xen-music/index.mjs';
import {DEFAULT_REFERENCE} from '../reference.mjs';
const initial=()=>normalizeDocument({music:createProject(),reference:DEFAULT_REFERENCE});
function storageFixture(){
  const map=new Map();let fail=false;
  return {getItem:k=>map.get(k)??null,setItem(k,v){if(fail)throw Error('quota');map.set(k,v);},
    removeItem:k=>map.delete(k),fail:()=>{fail=true;}};
}
function fixture(storage=storageFixture()){
  const statuses=[];let fn;
  const recovery=createRecovery({storage,encode:d=>serializeWorkstation(d.music,d.reference),
    decode:s=>normalizeDocument(deserializeWorkstation(s)),onStatus:s=>statuses.push(s),
    setTimer:cb=>{fn=cb;return 1;},clearTimer:()=>{fn=null;},now:()=>42});
  return {storage,recovery,statuses,tick(){fn?.();}};
}
const edit=d=>({...d,music:addEvent(d.music,createNote({id:'a',start:0,duration:1,pitch:9000}))});
test('reference edits and music changes share one undo history; invalid replacements atomic',()=>{
  const h=createDocumentHistory(initial());
  h.commit(edit);const music=h.snapshot().value.music;
  h.commit(d=>({...d,reference:{...d.reference,rootHz:432}}));
  assert.equal(h.snapshot().value.music,music);assert.equal(h.snapshot().dirty,true);
  h.undo();assert.equal(h.snapshot().value.reference.rootHz,220);
  h.undo();assert.equal(h.snapshot().dirty,false);
  h.redo();h.redo();assert.equal(h.snapshot().value.reference.rootHz,432);
  assert.equal(h.commit(d=>({...d,reference:{...d.reference}})),false);
  const before=h.snapshot();
  assert.throws(()=>h.replace({...before.value,reference:{...DEFAULT_REFERENCE,rootHz:0}}));
  assert.deepEqual(h.snapshot(),before);
});
test('debounced recovery restores latest validated working copy; pending slot protected',()=>{
  const f=fixture(),d=normalizeDocument(edit(initial()));
  f.recovery.queue(initial(),false);f.recovery.queue(d,true);f.tick();
  const raw=f.storage.getItem(RECOVERY_KEY);assert.ok(raw);
  const g=fixture(f.storage);assert.equal(g.recovery.hasPending(),true);
  g.recovery.queue(initial(),false);assert.equal(g.recovery.flush(),false);
  assert.equal(g.storage.getItem(RECOVERY_KEY),raw);
  assert.deepEqual(g.recovery.read(),{value:d,dirty:true,savedAt:42});
  assert.equal(g.recovery.resolve(),true);g.recovery.queue(d,true);assert.equal(g.recovery.flush(),true);
});
test('quota, unavailable storage, malformed recovery and external change are visible and non-destructive',()=>{
  const unavailable=fixture(null);assert.equal(unavailable.statuses.at(-1).state,'unavailable');
  const f=fixture();f.storage.fail();f.recovery.queue(initial(),true);
  assert.equal(f.recovery.flush(),false);assert.equal(f.statuses.at(-1).state,'error');
  const g=fixture();g.storage.setItem(RECOVERY_KEY,'not JSON');const h=fixture(g.storage);
  assert.throws(()=>h.recovery.read());h.recovery.queue(initial(),false);assert.equal(h.recovery.flush(),false);
  assert.equal(g.storage.getItem(RECOVERY_KEY),'not JSON');
  assert.equal(h.recovery.discard(),true);assert.equal(g.storage.getItem(RECOVERY_KEY),null);
  const a=fixture(),b=fixture(a.storage);
  a.recovery.queue(normalizeDocument(edit(initial())),true);a.recovery.flush();
  const raw=a.storage.getItem(RECOVERY_KEY);b.recovery.queue(initial(),false);
  assert.equal(b.recovery.flush(),false);assert.equal(b.statuses.at(-1).state,'conflict');
  assert.equal(a.storage.getItem(RECOVERY_KEY),raw);
});

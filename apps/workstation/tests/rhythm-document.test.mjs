import test from 'node:test';import assert from 'node:assert/strict';
import {createProject,createNote,createAnchoredProject,createBeatEvent,replaceEvent,shiftedEvent} from '../../../packages/xen-music/index.mjs';
import {createReferenceGrid,createConstantTempoMap} from '../../../packages/xen-rhythm/index.mjs';
import {DEFAULT_REFERENCE} from '../reference.mjs';
import {withCanonicalMusic,encodeRhythmDocument,decodeRhythmDocument,reconcileCanvasEdit} from '../rhythm-document.mjs';
import {createDocumentHistory} from '../document.mjs';
test('v3 grid and exact beat trajectory survive load, move and undo; legacy exports remain v1',()=>{
 const reference=DEFAULT_REFERENCE,legacy={music:createProject([createNote({id:'s',start:0,duration:.2,pitch:9000})]),reference};
 assert.equal(JSON.parse(encodeRhythmDocument(legacy)).format,'xen-workstation-v1');
 const e=createBeatEvent({anchor:'beats',id:'b',startBeat:'1/3',durationBeats:'2/3',amplitude:.1,pitchCurve:[{offsetBeats:'0/1',pitch:9000},{offsetBeats:'1/3',pitch:9100}]});
 const p=createAnchoredProject({tempoMap:createConstantTempoMap(120),events:[e]});
 const grid=createReferenceGrid({period:1}),doc=withCanonicalMusic(legacy,p,grid),loaded=decodeRhythmDocument(encodeRhythmDocument(doc));
 assert.deepEqual(loaded.anchored,p);assert.deepEqual(loaded.rhythm,grid);
 const h=createDocumentHistory(loaded),original=h.snapshot().value.music.events[0];
 h.commit(d=>reconcileCanvasEdit(d,replaceEvent(d.music,'b',shiftedEvent(original,{deltaSeconds:.5-original.start})),{snap:true,groupMove:true}),'Move event');
 assert.equal(h.snapshot().value.anchored.events[0].startBeat,'1/1');assert.deepEqual(h.snapshot().value.anchored.events[0].pitchCurve,e.pitchCurve);
 h.undo();assert.equal(h.snapshot().value.anchored.events[0].startBeat,'1/3');h.redo();assert.equal(h.snapshot().value.anchored.events[0].startBeat,'1/1');
});

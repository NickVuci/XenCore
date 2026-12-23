import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPitchContourProject,createSecondsEvent} from '../../xen-music/index.mjs';
import {createPitchDocument,encodePitchDocument,decodePitchDocument} from '../pitch-document.mjs';
import {prepareNativeEdit,nativeEventId} from '../native-canvas-edit.mjs';

// Bass and Chords tracks with an instrument each, as a Tonnetz link makes them (4 notes of 22-EDO).
const bassAndChords=readFileSync(new URL('./fixtures/bass-and-chords.json',import.meta.url),'utf8');

test('copy and paste a deleted seconds curve from a snapshot without changing its knots or gain',()=>{
 const curve=createSecondsEvent({id:'glide',start:3,duration:.8,amplitude:.2,
  pitchCurve:[{offsetSeconds:0,pitch:9100},{offsetSeconds:.38,pitch:9270}]});
 const source=createPitchDocument({project:createPitchContourProject({events:[curve]})});
 const empty=prepareNativeEdit(source,{}, {kind:'delete',ids:['glide']}).document;
 const plan=prepareNativeEdit(empty,{}, {kind:'paste',source,ids:['glide'],newIds:['copy'],target:1.25});
 assert.deepEqual(plan.document.project.events[0].event,{...curve.event,id:'copy',start:1.25});
 assert.equal(empty.project.events.length,0);
});

test('duplicate Bass and Chords in place with fresh IDs, exact beats, pitch identity and instruments',()=>{
 const source=decodePitchDocument(bassAndChords);
 const ids=source.project.events.map(nativeEventId),newIds=ids.map(id=>id+'-2');
 const {document}=prepareNativeEdit(source,{}, {kind:'duplicate',source,ids,newIds});
 const loaded=decodePitchDocument(encodePitchDocument(document));
 assert.equal(loaded.project.events.length,8);
 for(const [i,id] of ids.entries()){
  const event=loaded.project.events.find(e=>e.id===newIds[i]);
  assert.equal(event.startBeat,'3/2');
  assert.equal(event.durationBeats,'3/2');
  assert.deepEqual(event.pitchAnchor,source.project.events[i].pitchAnchor);
  assert.deepEqual(loaded.sound.events[newIds[i]],source.sound.events[id]);
 }
 assert.equal(loaded.tracks[1].events.length,6);
 assert.equal(source.tracks[1].events.length,3);
 assert.throws(()=>prepareNativeEdit(source,{}, {kind:'duplicate',source,ids,newIds:ids}));
});

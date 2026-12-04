import test from 'node:test';import assert from 'node:assert/strict';
import {metronomeAudioEvents} from '../index.mjs';
import {createReferenceGrid,createConstantTempoMap} from '../../xen-rhythm/index.mjs';
const grid=createReferenceGrid({period:4,levels:[{id:'pulse',role:'pulse',steps:[1,1,1,1]}]}),map=createConstantTempoMap(120);
test('clicks share project time, seek excludes preceding clicks, no tail extension',()=>{
 const clicks=metronomeAudioEvents(grid,map,.25,2.01);
 assert.deepEqual(clicks.map(e=>e.onsetAudioSeconds),[.25,.75,1.25,1.75]);
 assert.equal(clicks[3].frequencyHz,1320);assert.equal(clicks[0].frequencyHz,880);
 assert.equal(clicks[3].releaseAudioSeconds,2.01-.25);
 assert.equal(metronomeAudioEvents(grid,map,.5,1)[0].onsetAudioSeconds,0);
});

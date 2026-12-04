import test from 'node:test';import assert from 'node:assert/strict';
import {collectionMetronomeAudioEvents,metronomeAudioEvents} from '../index.mjs';
import {createPulseReferenceCollection,createConstantTempoMap,createTempoMap,projectBeat} from '../../xen-rhythm/index.mjs';
const c=createPulseReferenceCollection({period:2,streams:[{id:'A',count:2},{id:'B',count:4}]}),m=createConstantTempoMap(120);
const streams=[{id:'low',selection:[{gridId:'A',levelId:'pulse'}],frequencyHz:440,accentHz:660},{id:'high',selection:[{gridId:'B',levelId:'pulse'},{gridId:'B',levelId:'cycle'}],frequencyHz:1100,accentHz:1500}];
test('separate and merged click coincidence, accents and stable identities',()=>{
 const separate=collectionMetronomeAudioEvents(c,m,0,1,{streams,coincidence:'separate'});
 assert.deepEqual(separate.map(v=>[v.onsetAudioSeconds,v.frequencyHz]),[[0,440],[0,1500],[.25,1100],[.5,440],[.5,1100],[.75,1100]]);
 assert.equal(new Set(separate.map(v=>v.voiceId)).size,6);
 const merged=collectionMetronomeAudioEvents(c,m,0,1,{streams,coincidence:'merge'});
 assert.deepEqual(merged.map(v=>[v.onsetAudioSeconds,v.frequencyHz]),[[0,1500],[.25,1100],[.5,440],[.75,1100]]);
 assert.deepEqual(collectionMetronomeAudioEvents(c,m,0,1,{streams:[]}),[]);
 const one={format:c.format,grids:[c.grids[0]]};
 assert.deepEqual(collectionMetronomeAudioEvents(one,m,0,1),metronomeAudioEvents(c.grids[0].grid,m,0,1));
});
test('shared budgets count premerge voices and stream memberships; no tail extension',()=>{
 assert.throws(()=>collectionMetronomeAudioEvents(c,m,0,1,{streams,maxVoices:5}),/voice limit/);
 assert.throws(()=>collectionMetronomeAudioEvents(c,m,0,1,{streams,maxMatches:2}),/match limit/);
 assert.throws(()=>collectionMetronomeAudioEvents(c,m,0,1,{streams,maxCandidates:2}),/limit/i);
 assert.throws(()=>collectionMetronomeAudioEvents(c,m,0,1,{streams:[streams[0],streams[0]]}),/duplicate/);
 const result=collectionMetronomeAudioEvents(c,m,.25,.51,{streams,coincidence:'separate'});
 assert.deepEqual(result.map(v=>v.onsetAudioSeconds),[0,.25,.25]);assert.ok(result.every(v=>v.releaseAudioSeconds<=.26));
 assert.equal(result.at(-1).releaseAudioSeconds,.26);
});
test('variable tempo click coordinates agree with independent integral',()=>{
 const map=createTempoMap({points:[{beat:0,bpm:60,interpolation:'linear-bpm'},{beat:2,bpm:120,interpolation:'step'}]});
 const result=collectionMetronomeAudioEvents(c,map,.2,projectBeat(map,2).seconds,{streams,coincidence:'separate'});
 const expected=[.5,1,1,1.5].map(b=>2*Math.log1p(b/2)-.2);
 assert.equal(result.length,expected.length);assert.ok(result.every((v,i)=>Math.abs(v.onsetAudioSeconds-expected[i])<1e-12));
});

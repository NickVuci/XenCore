import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../tracks-document.mjs';
import {createPitchDocument,encodePitchDocument,decodePitchDocument} from '../pitch-document.mjs';
import {createPitchContourProject,createSecondsEvent} from '../../../packages/xen-music/index.mjs';

const ev=id=>createSecondsEvent({id,start:0,duration:1,amplitude:.5,pitchCurve:[{offsetSeconds:0,pitch:4800}]});
const project=createPitchContourProject({events:['a','b','c'].map(ev)});

test('no tracks section by default, and one plain track writes nothing',()=>{
 assert.equal(T.validateTracks(null,[]),null);
 assert.equal(T.validateTracks([{id:'t1',name:'Track 1'}],[]),null);
 const doc=createPitchDocument({project});
 assert.equal(doc.tracks,null);assert.ok(!JSON.parse(encodePitchDocument(doc)).tracks);
 assert.deepEqual(T.readTracks(null),[T.DEFAULT_TRACK]);
});

test('membership: unlisted notes are on the first track, stale and duplicate ids drop',()=>{
 const t=T.validateTracks([{id:'t1',name:'Lead',tuning:'tuning',events:['a']},{id:'t2',name:'Bass',events:['b','gone','b']},{id:'t3',name:'Pad',events:['b','c']}],['a','b','c']);
 assert.deepEqual(JSON.parse(JSON.stringify(t)),[{id:'t1',name:'Lead',tuning:'tuning'},{id:'t2',name:'Bass',events:['b']},{id:'t3',name:'Pad',events:['c']}]);
 assert.equal(T.trackOf(t,'a').id,'t1');assert.equal(T.trackOf(t,'b').id,'t2');assert.equal(T.trackOf(t,'c').id,'t3');
 assert.deepEqual(T.eventsOf(t,'t1',['a','b','c']),['a']);
});

test('invalid sections are rejected',()=>{
 assert.throws(()=>T.validateTracks({},[]),/list of tracks/);
 assert.throws(()=>T.validateTracks([{id:'t1',name:''}],[]),/name/);
 assert.throws(()=>T.validateTracks([{id:'t 1',name:'x'}],[]),/id/);
 assert.throws(()=>T.validateTracks([{id:'t1',name:'a'},{id:'t1',name:'b'}],[]),/duplicate/);
 assert.throws(()=>T.validateTracks([{id:'t1',name:'a',colour:'red'}],[]));
});

test('changes: add with defaults, move, set, rename, reorder and remove',()=>{
 const ids=['a','b','c'];
 let t=T.validateTracks(T.withTrackChange(null,{kind:'set',id:'t1',field:'tuning',value:'tuning'}),ids);
 t=T.validateTracks(T.withTrackChange(t,{kind:'add',from:'t1'}),ids);
 assert.deepEqual(t[1],{id:'t2',name:'Track 2',tuning:'tuning'});
 t=T.validateTracks(T.withTrackChange(t,{kind:'move',id:'t2',events:['b','c']}),ids);
 assert.equal(T.trackOf(t,'c').id,'t2');
 t=T.validateTracks(T.withTrackChange(t,{kind:'set',id:'t2',field:'instrument',value:'i1'}),ids);
 t=T.validateTracks(T.withTrackChange(t,{kind:'rename',id:'t2',name:' Bass '}),ids);assert.equal(t[1].name,'Bass');
 t=T.validateTracks(T.withTrackChange(t,{kind:'order',id:'t2',delta:-1,eventIds:ids}),ids);
 assert.deepEqual(t.map(x=>x.id),['t2','t1']);assert.equal(T.trackOf(t,'a').id,'t1');assert.equal(T.trackOf(t,'b').id,'t2');
 t=T.validateTracks(T.withTrackChange(t,{kind:'move',id:'t2',events:['a']}),ids);assert.equal(T.trackOf(t,'a').id,'t2');
 t=T.validateTracks(T.withTrackChange(t,{kind:'remove',id:'t1'}),ids);
 assert.equal(t.length,1);assert.equal(T.trackOf(t,'a').id,'t2');
 assert.throws(()=>T.withTrackChange(t,{kind:'remove',id:'t2'}),/at least one/);
 assert.deepEqual(T.withNewEvents(t,'t2',['z']),t,'the first track needs no listing');
});

test('tracks round-trip through the project file and follow deleted notes',()=>{
 const tracks=[{id:'t1',name:'Lead'},{id:'t2',name:'Bass',rhythm:'main',events:['b']}];
 const doc=createPitchDocument({project,tracks});
 const text=encodePitchDocument(doc);assert.deepEqual(JSON.parse(text).tracks,tracks);
 assert.deepEqual(JSON.parse(JSON.stringify(decodePitchDocument(text).tracks)),tracks);
 const fewer=createPitchDocument({project:createPitchContourProject({events:[ev('a')]}),tracks:doc.tracks});
 assert.deepEqual(JSON.parse(JSON.stringify(fewer.tracks)),[{id:'t1',name:'Lead'},{id:'t2',name:'Bass',rhythm:'main'}]);
});
